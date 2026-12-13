import Block from '../models/Block.js';
import Flat from '../models/Flat.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import Complaint from '../models/Complaint.js';
import Announcement from '../models/Announcement.js';
import ElectricityBill from '../models/ElectricityBill.js';
import { generateAIResponse, parseAIJson } from '../services/aiService.js';

const buildRoleScopedContext = async (user) => {
  const userDoc = await User.findById(user._id).populate('block', 'name').lean();
  const blockName = userDoc?.block?.name || 'Unassigned';

  // Fetch personal flat bills for ANY user who owns a flat (including Admin & Secretary)
  let myPersonalDues = null;
  if (userDoc?.flatNumber || userDoc?.flat) {
    const [myMaint, myElec] = await Promise.all([
      Payment.find({ resident: user._id }).populate('bill', 'month year').sort('-createdAt').limit(5).lean(),
      ElectricityBill.find({
        $or: [{ resident: user._id }, ...(userDoc.flatNumber ? [{ flatNumber: userDoc.flatNumber }] : [])],
      })
        .sort('-createdAt')
        .limit(5)
        .lean(),
    ]);
    myPersonalDues = {
      myFlat: userDoc.flatNumber,
      pendingMaintenanceINR: myMaint.filter((p) => p.status === 'pending').reduce((s, p) => s + (p.totalPaid || p.amount || 0), 0),
      pendingElectricityINR: myElec.filter((e) => e.status !== 'paid').reduce((s, e) => s + (e.amount || 0), 0),
      recentElectricityBills: myElec.map((e) => `${e.utilityProvider || 'Utility'} ${e.month} ${e.year}: ₹${e.amount} (${e.status})`),
    };
  }

  if (user.role === 'admin') {
    const [totalBlocks, totalFlats, totalResidents, paidPayments, pendingPayments, openComplaints, announcements, electricityPending] =
      await Promise.all([
        Block.countDocuments(),
        Flat.countDocuments(),
        User.countDocuments({ role: 'resident' }),
        Payment.find({ status: 'paid' }).lean(),
        Payment.find({ status: 'pending' }).populate('flat', 'flatNumber').populate('block', 'name').limit(10).lean(),
        Complaint.find({ status: { $in: ['Pending', 'In Progress'] } }).populate('block', 'name').limit(10).lean(),
        Announcement.find({ status: 'active' }).sort('-createdAt').limit(5).lean(),
        ElectricityBill.find({ status: { $ne: 'paid' } }).populate('block', 'name').limit(10).lean(),
      ]);

    const totalCollected = paidPayments.reduce((s, p) => s + (p.totalPaid || 0), 0);
    const totalPending = pendingPayments.reduce((s, p) => s + (p.amount || 0), 0);

    return {
      roleLabel: 'Main Secretary (Admin)',
      scope: 'Entire Society',
      myPersonalDues,
      stats: {
        totalBlocks,
        totalFlats,
        totalResidents,
        totalCollectedINR: totalCollected,
        totalPendingINR: totalPending,
        openComplaintsCount: openComplaints.length,
        pendingCommonElectricityCount: electricityPending.filter((e) => e.billType === 'common_area' || !e.flatNumber).length,
        pendingFlatElectricityCount: electricityPending.filter((e) => e.billType === 'flat' || e.flatNumber).length,
      },
      pendingFlatsSample: pendingPayments.map((p) => `${p.block?.name || ''} ${p.flat?.flatNumber || ''} (₹${p.amount})`),
      openComplaintsSample: openComplaints.map((c) => `[${c.priority}] ${c.category} - ${c.title} (${c.flatNumber}, ${c.status})`),
      recentAnnouncements: announcements.map((a) => `${a.title} (${a.priority})`),
    };
  }

  if (user.role === 'secretary') {
    const blockId = user.block;
    const [totalFlats, totalResidents, paidPayments, pendingPayments, openComplaints, announcements, electricityPending] =
      await Promise.all([
        Flat.countDocuments({ block: blockId }),
        User.countDocuments({ block: blockId, role: 'resident' }),
        Payment.find({ block: blockId, status: 'paid' }).lean(),
        Payment.find({ block: blockId, status: 'pending' }).populate('flat', 'flatNumber').limit(10).lean(),
        Complaint.find({ block: blockId, status: { $in: ['Pending', 'In Progress'] } }).limit(10).lean(),
        Announcement.find({ status: 'active', $or: [{ scope: 'society' }, { targetBlocks: blockId }] })
          .sort('-createdAt')
          .limit(5)
          .lean(),
        ElectricityBill.find({ block: blockId, status: { $ne: 'paid' } }).limit(10).lean(),
      ]);

    const totalCollected = paidPayments.reduce((s, p) => s + (p.totalPaid || 0), 0);
    const totalPending = pendingPayments.reduce((s, p) => s + (p.amount || 0), 0);

    return {
      roleLabel: `Block Secretary (${blockName})`,
      scope: blockName,
      myPersonalDues,
      stats: {
        totalFlats,
        totalResidents,
        totalCollectedINR: totalCollected,
        totalPendingINR: totalPending,
        openComplaintsCount: openComplaints.length,
        pendingElectricityCount: electricityPending.length,
      },
      pendingFlatsSample: pendingPayments.map((p) => `Flat ${p.flat?.flatNumber || ''} (₹${p.amount})`),
      openComplaintsSample: openComplaints.map((c) => `[${c.priority}] ${c.category} - ${c.title} (${c.flatNumber}, ${c.status})`),
      recentAnnouncements: announcements.map((a) => `${a.title} (${a.priority})`),
    };
  }

  // Resident
  const [myPayments, myElectricity, myComplaints, announcements] = await Promise.all([
    Payment.find({ resident: user._id }).populate('bill', 'month year dueDate').sort('-createdAt').limit(8).lean(),
    ElectricityBill.find(user.flatNumber ? { flatNumber: user.flatNumber } : { resident: user._id }).sort('-createdAt').limit(5).lean(),
    Complaint.find({ resident: user._id }).sort('-createdAt').limit(5).lean(),
    Announcement.find({ status: 'active', $or: [{ scope: 'society' }, { targetBlocks: user.block }] })
      .sort('-createdAt')
      .limit(5)
      .lean(),
  ]);

  const pendingDues = myPayments
    .filter((p) => p.status === 'pending')
    .reduce((s, p) => s + (p.totalPaid || p.amount || 0), 0);

  return {
    roleLabel: `Resident (${userDoc?.fullName})`,
    scope: `${blockName} - Flat ${userDoc?.flatNumber || 'N/A'}`,
    stats: {
      pendingMaintenanceINR: pendingDues,
      pendingBillsCount: myPayments.filter((p) => p.status === 'pending').length,
      paidBillsCount: myPayments.filter((p) => p.status === 'paid').length,
      electricityBillsPending: myElectricity.filter((e) => e.status !== 'paid').length,
      myOpenComplaints: myComplaints.filter((c) => c.status === 'Pending' || c.status === 'In Progress').length,
    },
    myRecentPayments: myPayments.map((p) => `${p.bill?.month || ''} ${p.bill?.year || ''}: ₹${p.totalPaid} (${p.status})`),
    myElectricityBills: myElectricity.map((e) => `${e.month} ${e.year}: ₹${e.amount} (${e.unitsConsumed} kWh, ${e.status})`),
    myComplaints: myComplaints.map((c) => `${c.title} [${c.category}] - ${c.status}`),
    recentAnnouncements: announcements.map((a) => `${a.title} (${a.priority})`),
  };
};

export const chatWithAI = async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter a message for SocietyAI' });
    }

    const context = await buildRoleScopedContext(req.user);
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((h) => `${h.role === 'user' ? 'User' : 'SocietyAI'}: ${h.content}`)
          .join('\n')
      : '';

    const prompt = `You are SocietyAI, the intelligent assistant built into the SocietyOS Residential Society Management Platform.
Always be concise, helpful, accurate, and polite. Use INR (₹) for currency. Never fabricate database numbers outside the provided context.

Current User Context (Live from MongoDB):
${JSON.stringify(context, null, 2)}

${recentHistory ? `Recent Conversation:\n${recentHistory}\n` : ''}
User Request: ${message.trim()}

Respond clearly with actionable bullet points or short paragraphs.`;

    const reply = await generateAIResponse(prompt);

    res.status(200).json({
      success: true,
      reply,
      model: 'gemini-3.1-flash-lite',
      contextSummary: {
        roleLabel: context.roleLabel,
        scope: context.scope,
      },
    });
  } catch (error) {
    console.error('[AI Chat Error]:', error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to get response from Gemini AI',
    });
  }
};

export const draftAnnouncement = async (req, res) => {
  try {
    const { topic, tone = 'professional', scope = 'society' } = req.body;
    if (!topic || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide a topic or brief note to draft' });
    }

    const prompt = `Draft a clear residential society announcement notice.
Topic: ${topic.trim()}
Tone: ${tone}
Scope: ${scope}

Return ONLY valid JSON with exact keys:
{
  "title": "short clear notice title",
  "description": "well-structured notice body (2-4 sentences, polite and clear)",
  "priority": "normal" | "high" | "urgent"
}`;

    const raw = await generateAIResponse(prompt);
    const parsed = parseAIJson(raw, {
      title: topic.trim().slice(0, 80),
      description: raw || topic.trim(),
      priority: 'normal',
    });

    res.status(200).json({
      success: true,
      draft: {
        title: parsed.title || topic.trim(),
        description: parsed.description || raw,
        priority: ['normal', 'high', 'urgent'].includes(parsed.priority) ? parsed.priority : 'normal',
      },
    });
  } catch (error) {
    console.error('[AI Draft Announcement Error]:', error.message);
    res.status(500).json({ success: false, message: error.message || 'AI drafting failed' });
  }
};

export const analyzeComplaint = async (req, res) => {
  try {
    const { mode = 'triage', title = '', description = '', category = '', status = '', flatNumber = '' } = req.body;

    if (!description.trim() && !title.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide complaint title or description' });
    }

    if (mode === 'resolve') {
      const prompt = `You are helping a society manager resolve a resident complaint.
Flat: ${flatNumber || 'N/A'}
Category: ${category || 'General'}
Current Status: ${status || 'Pending'}
Title: ${title}
Description: ${description}

Return ONLY valid JSON with exact keys:
{
  "resolutionNote": "polite, specific 1-2 sentence update note to send to the resident",
  "suggestedStatus": "In Progress" | "Resolved",
  "actionSteps": ["step 1", "step 2"]
}`;
      const raw = await generateAIResponse(prompt);
      const parsed = parseAIJson(raw, {
        resolutionNote: raw,
        suggestedStatus: 'In Progress',
        actionSteps: [],
      });
      return res.status(200).json({ success: true, analysis: parsed });
    }

    const prompt = `Analyze this residential society resident complaint and classify it.
Title: ${title}
Description: ${description}

Allowed categories: ["Water", "Electricity", "Cleaning", "Security", "Parking", "Lift", "Maintenance", "Other"]
Allowed priorities: ["low", "medium", "high", "urgent"]

Return ONLY valid JSON with exact keys:
{
  "category": "one of allowed categories",
  "priority": "one of allowed priorities",
  "tips": "short 1-sentence immediate safety or interim tip for the resident"
}`;

    const raw = await generateAIResponse(prompt);
    const allowedCategories = ['Water', 'Electricity', 'Cleaning', 'Security', 'Parking', 'Lift', 'Maintenance', 'Other'];
    const allowedPriorities = ['low', 'medium', 'high', 'urgent'];
    const parsed = parseAIJson(raw, {
      category: 'Maintenance',
      priority: 'medium',
      tips: raw,
    });

    res.status(200).json({
      success: true,
      analysis: {
        category: allowedCategories.includes(parsed.category) ? parsed.category : 'Other',
        priority: allowedPriorities.includes(parsed.priority) ? parsed.priority : 'medium',
        tips: parsed.tips || '',
      },
    });
  } catch (error) {
    console.error('[AI Complaint Analyze Error]:', error.message);
    res.status(500).json({ success: false, message: error.message || 'AI complaint analysis failed' });
  }
};

export const getAIInsights = async (req, res) => {
  try {
    const context = await buildRoleScopedContext(req.user);

    const prompt = `You are SocietyAI analytics engine. Based strictly on this live role-scoped society data, generate concise operational insights.
Data:
${JSON.stringify(context, null, 2)}

Return ONLY valid JSON with exact keys:
{
  "summary": "2-sentence executive summary of current status",
  "highlights": ["3 concise key observations using the actual numbers"],
  "recommendations": ["3 practical next actions tailored to this user's role"]
}`;

    const raw = await generateAIResponse(prompt);
    const parsed = parseAIJson(raw, {
      summary: raw,
      highlights: [],
      recommendations: [],
    });

    res.status(200).json({
      success: true,
      insights: {
        summary: parsed.summary || raw,
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      },
      contextSummary: context,
    });
  } catch (error) {
    console.error('[AI Insights Error]:', error.message);
    res.status(500).json({ success: false, message: error.message || 'AI insights generation failed' });
  }
};
