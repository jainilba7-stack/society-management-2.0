import Bill from '../models/Bill.js';
import Expense from '../models/Expense.js';
import Complaint from '../models/Complaint.js';
import { uploadToCloudinary, generateAIResponse, parseAIJson } from '../services/appServices.js';

const getFundSummary = async () => {
  const [paidBills, expenses] = await Promise.all([
    Bill.find({ status: 'paid' }).select('totalPaid').lean(),
    Expense.find().select('amount').lean(),
  ]);
  const totalCollected = paidBills.reduce((s, b) => s + (b.totalPaid || 0), 0);
  const totalSpent = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  return { totalCollected, totalSpent, availableBalance: totalCollected - totalSpent };
};

export const addExpense = async (req, res, next) => {
  try {
    const { title, category, amount, vendorName, expenseDate } = req.body;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Mandatory vendor bill receipt is required' });
    }
    if (!title || !amount) {
      return res.status(400).json({ success: false, message: 'Title and amount are required' });
    }

    const receiptImageUrl = await uploadToCloudinary(req.file.buffer, 'society_expenses');
    const expense = await Expense.create({
      title: title.trim(),
      category: category || 'Maintenance',
      amount: Number(amount),
      vendorName: vendorName || '',
      receiptImageUrl,
      spentBy: req.user._id,
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
    });

    res.status(201).json({ success: true, message: 'Verified expense logged', expense });
  } catch (err) {
    next(err);
  }
};

export const getExpenses = async (req, res, next) => {
  try {
    const [expenses, fundSummary] = await Promise.all([
      Expense.find().populate('spentBy', 'fullName').sort('-expenseDate -createdAt'),
      getFundSummary(),
    ]);
    res.status(200).json({ success: true, expenses, fundSummary });
  } catch (err) {
    next(err);
  }
};

export const createComplaint = async (req, res, next) => {
  try {
    const { title, description, category, priority } = req.body;
    if (!title || !description) {
      return res.status(400).json({ success: false, message: 'Title and description are required' });
    }

    const imageUrl = req.file ? await uploadToCloudinary(req.file.buffer, 'society_complaints') : '';
    const complaint = await Complaint.create({
      title: title.trim(),
      description: description.trim(),
      category: category || 'Other',
      priority: priority || 'medium',
      resident: req.user._id,
      flatNumber: req.user.flatNumber || 'N/A',
      blockName: req.user.blockName || 'Block A',
      imageUrl,
    });

    res.status(201).json({ success: true, message: 'Complaint submitted', complaint });
  } catch (err) {
    next(err);
  }
};

export const getComplaints = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin' ? {} : { resident: req.user._id };
    const complaints = await Complaint.find(query).populate('resident', 'fullName').sort('-createdAt');
    res.status(200).json({ success: true, complaints });
  } catch (err) {
    next(err);
  }
};

export const updateComplaintStatus = async (req, res, next) => {
  try {
    const { status, resolutionNote } = req.body;
    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { status, resolutionNote: resolutionNote || '' },
      { new: true }
    );
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
    res.status(200).json({ success: true, message: 'Complaint updated', complaint });
  } catch (err) {
    next(err);
  }
};

const getAiServiceUrl = () => (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

const callPythonAI = async (endpoint, options = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 45000);
  try {
    const resp = await fetch(`${getAiServiceUrl()}${endpoint}`, {
      ...options,
      signal: controller.signal,
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.detail || data.message || 'Python AI service error');
    return data;
  } finally {
    clearTimeout(timeout);
  }
};

export const chatWithAI = async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message?.trim()) return res.status(400).json({ success: false, message: 'Message is required' });

    // Primary: Python LangChain + MongoDB Vector Hybrid RAG microservice
    try {
      const ragData = await callPythonAI('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 60000,
        body: JSON.stringify({
          message: message.trim(),
          userId: req.user._id.toString(),
          userRole: req.user.role,
          userName: req.user.fullName,
          history: Array.isArray(history) ? history.slice(-6) : [],
        }),
      });
      return res.status(200).json(ragData);
    } catch (pyErr) {
      console.warn('[Python RAG Fallback -> Node Gemini]:', pyErr.message);
    }

    // Fallback: Direct Node @google/genai grounded in live MongoDB stats
    const fundSummary = await getFundSummary();
    const [bills, recentExpenses, complaints] = await Promise.all([
      Bill.find(req.user.role === 'admin' ? {} : { resident: req.user._id }).sort('-createdAt').limit(8).lean(),
      Expense.find().sort('-createdAt').limit(5).lean(),
      Complaint.find(req.user.role === 'admin' ? {} : { resident: req.user._id }).sort('-createdAt').limit(6).lean(),
    ]);

    const context = {
      user: { name: req.user.fullName, role: req.user.role, block: req.user.blockName, flat: req.user.flatNumber },
      fundSummary,
      bills: bills.map((b) => `${b.title} (${b.flatNumber}): ₹${b.amount}, status=${b.status}`),
      recentSocietyExpenses: recentExpenses.map((e) => `${e.title} (${e.category}): ₹${e.amount}`),
      complaints: complaints.map((c) => `${c.title} [${c.category}/${c.priority}] - ${c.status}`),
    };

    const reply = await generateAIResponse(
      `You are SocietyAI, assistant for SocietyOS. Answer concisely using ONLY this live data (INR ₹):\n${JSON.stringify(context, null, 2)}\n\nUser Question: ${message.trim()}`
    );

    res.status(200).json({ success: true, reply, citations: [], confidence: 'medium', retrievalMethod: 'node_fallback' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'AI error' });
  }
};

export const analyzeComplaint = async (req, res) => {
  try {
    const { title = '', description = '' } = req.body;
    if (!title.trim() && !description.trim()) {
      return res.status(400).json({ success: false, message: 'Title or description required' });
    }

    try {
      const ragAnalysis = await callPythonAI('/analyze-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, blockName: req.user.blockName || '', userRole: req.user.role || 'resident' }),
      });
      return res.status(200).json(ragAnalysis);
    } catch (pyErr) {
      console.warn('[Python Complaint Fallback -> Node Gemini]:', pyErr.message);
    }

    const raw = await generateAIResponse(
      `Classify this residential society complaint.
Title: ${title}
Description: ${description}
Return ONLY valid JSON: {"category":"Water"|"Electricity"|"Cleaning"|"Security"|"Lift"|"Other","priority":"low"|"medium"|"high"|"urgent"}`
    );

    const parsed = parseAIJson(raw, { category: 'Other', priority: 'medium' });
    const cats = ['Water', 'Electricity', 'Cleaning', 'Security', 'Lift', 'Other'];
    const pris = ['low', 'medium', 'high', 'urgent'];

    res.status(200).json({
      success: true,
      category: cats.includes(parsed.category) ? parsed.category : 'Other',
      priority: pris.includes(parsed.priority) ? parsed.priority : 'medium',
      sopAdvice: '',
      activeSimilarInBlock: 0,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'AI analysis failed' });
  }
};

export const ingestRagDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a PDF, TXT, MD, or CSV file' });
    }
    const fd = new FormData();
    fd.append('file', new Blob([req.file.buffer], { type: req.file.mimetype || 'application/octet-stream' }), req.file.originalname);
    fd.append('visibility', req.body.visibility || 'public');
    fd.append('docType', req.body.docType || 'bylaws');

    const data = await callPythonAI('/ingest', { method: 'POST', body: fd, timeoutMs: 90000 });
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Document ingestion failed' });
  }
};

export const ingestRagUrl = async (req, res) => {
  try {
    const { url, visibility, docType } = req.body;
    if (!url?.trim()) return res.status(400).json({ success: false, message: 'Valid web URL is required' });
    const data = await callPythonAI('/ingest-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 90000,
      body: JSON.stringify({ url: url.trim(), visibility: visibility || 'public', docType: docType || 'web' }),
    });
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Web URL ingestion failed' });
  }
};

export const listRagDocuments = async (req, res) => {
  try {
    const data = await callPythonAI('/documents');
    const docs = req.user.role === 'admin'
      ? data.documents || []
      : (data.documents || []).filter((d) => d.visibility === 'public');
    res.status(200).json({ success: true, documents: docs });
  } catch (err) {
    res.status(200).json({ success: true, documents: [], offline: true, message: err.message });
  }
};

export const deleteRagDocument = async (req, res) => {
  try {
    const data = await callPythonAI(`/documents/${encodeURIComponent(req.params.sourceFile)}`, { method: 'DELETE' });
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Failed to delete document' });
  }
};

export const auditExpenseWithAI = async (req, res) => {
  try {
    const { title, category, amount, vendorName } = req.body;
    const data = await callPythonAI('/audit-expense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, category, amount: Number(amount), vendorName: vendorName || '' }),
    });
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Expense audit failed' });
  }
};

export const evalRagPipeline = async (req, res) => {
  try {
    const data = await callPythonAI('/eval', { timeoutMs: 30000 });
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'RAG evaluation failed' });
  }
};
