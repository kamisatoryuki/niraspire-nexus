import type { Language, ModuleId } from '../types/nexus';

export interface Translations {
  brand: {
    name: string;
    org: string;
    tagline: string;
    demoBadge: string;
    liveMode: string;
    previewMode: string;
  };
  nav: {
    groups: {
      overview: string;
      business: string;
      intelligence: string;
      research: string;
    };
    modules: Record<ModuleId, { title: string; short: string; desc: string }>;
  };
  common: {
    search: string;
    searchPlaceholder: string;
    notifications: string;
    markAllRead: string;
    noNotifications: string;
    language: string;
    signInGoogle: string;
    signOut: string;
    enterDemoPreview: string;
    save: string;
    cancel: string;
    create: string;
    edit: string;
    delete: string;
    close: string;
    filter: string;
    all: string;
    status: string;
    actions: string;
    date: string;
    amount: string;
    currency: string;
    notes: string;
    emptyState: string;
    loading: string;
    noResults: string;
    demoRecord: string;
    liveRecord: string;
    back: string;
    viewDetails: string;
    addRecord: string;
    submit: string;
    reset: string;
    role: string;
    member: string;
    owner: string;
    email: string;
    country: string;
    priority: string;
    progress: string;
    deadline: string;
    exportJson: string;
    seedDemoToCloud: string;
    readOnlyDemoNotice: string;
  };
  dashboard: {
    welcome: string;
    subtitle: string;
    activeProjects: string;
    totalClients: string;
    activeLeads: string;
    monthlyRevenue: string;
    monthlyExpenses: string;
    netProfit: string;
    outstandingInvoices: string;
    openTasks: string;
    pendingRevisions: string;
    unreadNotifications: string;
    revenueVsExpenses: string;
    recentActivity: string;
    memberDirectory: string;
    inviteMember: string;
    orgProfile: string;
    systemStatus: string;
    pipelineHealth: string;
  };
  crm: {
    pipeline: string;
    clients: string;
    services: string;
    proposals: string;
    newLead: string;
    newClient: string;
    newService: string;
    newProposal: string;
    convertToClient: string;
    alreadyConverted: string;
    createProjectFromClient: string;
    stages: Record<string, string>;
  };
  projects: {
    newProject: string;
    newTask: string;
    boardView: string;
    listView: string;
    milestones: string;
    revisions: string;
    addMilestone: string;
    budget: string;
    profitability: string;
    statuses: Record<string, string>;
  };
  finance: {
    ledger: string;
    invoices: string;
    profitSharing: string;
    reports: string;
    income: string;
    projectExpense: string;
    overheadExpense: string;
    grossProfit: string;
    netProfit: string;
    recordTransaction: string;
    createInvoice: string;
    markPaid: string;
    reverseEntry: string;
    runSettlement: string;
    alreadySettled: string;
    allocationFormula: string;
    immutabilityNotice: string;
  };
  aiCouncil: {
    selectAgent: string;
    contextDocs: string;
    promptPlaceholder: string;
    consultAgent: string;
    generating: string;
    proposals: string;
    approve: string;
    reject: string;
    sendToProposals: string;
    decisionSummary: string;
    assumptions: string;
    evidence: string;
    risks: string;
    swot: string;
    recommendations: string;
    governanceNotice: string;
  };
  knowledge: {
    newDoc: string;
    editor: string;
    preview: string;
    versionHistory: string;
    revisionSummary: string;
    saveVersion: string;
  };
  engineering: {
    newRecord: string;
    analyzeWithAI: string;
    analyzing: string;
    analysisResult: string;
  };
  qa: {
    testPlans: string;
    bugReports: string;
    checklists: string;
    newPlan: string;
    newBug: string;
    addTestCase: string;
    generateCasesAI: string;
    aiDraftLabel: string;
    executedLabel: string;
  };
  research: {
    promptPlayground: string;
    nl2sqlSandbox: string;
    experiments: string;
    runExperiment: string;
    runQuery: string;
    saveVersion: string;
    sandboxWarning: string;
    systemInstruction: string;
    expectedOutput: string;
    exactMatch: string;
  };
  learning: {
    paths: string;
    newPath: string;
    lessons: string;
    quiz: string;
    submitQuiz: string;
    generateExerciseAI: string;
    completion: string;
  };
  worldLogic: {
    isolationNotice: string;
    newWorld: string;
    axioms: string;
    resources: string;
    abilities: string;
    simulator: string;
    consistencyReport: string;
    runSimulation: string;
    addAxiom: string;
    addResource: string;
    addAbility: string;
    consistent: string;
    contradictionsFound: string;
  };
  workspace: {
    channels: string;
    newChannel: string;
    messagePlaceholder: string;
    send: string;
    delivered: string;
    realtimeSync: string;
  };
  auth: {
    title: string;
    subtitle: string;
    googleHint: string;
    emailNotice: string;
    demoOptionTitle: string;
    demoOptionDesc: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: {
      name: 'Niraspire Nexus',
      org: 'Niraspire Labs',
      tagline: 'Explore. Create. Aspire.',
      demoBadge: 'DEMO DATA',
      liveMode: 'Cloud Connected',
      previewMode: 'Demo Sandbox',
    },
    nav: {
      groups: {
        overview: 'Overview',
        business: 'Business Operations',
        intelligence: 'Intelligence & Engineering',
        research: 'Research & Experiments',
      },
      modules: {
        core: { title: 'Nexus Core', short: 'Core', desc: 'Executive overview, members, roles, and audit activity' },
        crm: { title: 'Business & CRM', short: 'CRM', desc: 'Leads, clients, service catalog, and commercial proposals' },
        projects: { title: 'Project Management', short: 'Projects', desc: 'Delivery tracking, milestones, Kanban tasks, and revisions' },
        finance: { title: 'Finance Center', short: 'Finance', desc: 'Minor-unit ledger, invoices, profitability, and settlements' },
        ai_council: { title: 'AI Council', short: 'AI Council', desc: 'Specialized Gemini agents with human approval governance' },
        knowledge: { title: 'Knowledge Base', short: 'Knowledge', desc: 'Versioned SOPs, ADRs, specifications, and documentation' },
        engineering: { title: 'Engineering Lab', short: 'Engineering', desc: 'Architecture notes, snippets, debugging, and AI review' },
        qa: { title: 'QA & Testing', short: 'QA Studio', desc: 'Test plans, manual executions, bugs, and review checklists' },
        research: { title: 'AI Research Lab', short: 'Research', desc: 'Prompt playground, model experiments, and NL2SQL sandbox' },
        learning: { title: 'Learning Center', short: 'Learning', desc: 'Engineering & AI learning paths, lessons, and quizzes' },
        world_logic: { title: 'World Logic Lab', short: 'World Logic', desc: 'Isolated experimental fictional systems and simulations' },
        workspace: { title: 'Team Workspace', short: 'Workspace', desc: 'Channels, project threads, and team messaging' },
      },
    },
    common: {
      search: 'Search',
      searchPlaceholder: 'Search projects, clients, docs, bugs...',
      notifications: 'Notifications',
      markAllRead: 'Mark all read',
      noNotifications: 'No notifications yet.',
      language: 'Language',
      signInGoogle: 'Sign in with Google',
      signOut: 'Sign out',
      enterDemoPreview: 'Open Demo Organization',
      save: 'Save',
      cancel: 'Cancel',
      create: 'Create',
      edit: 'Edit',
      delete: 'Delete',
      close: 'Close',
      filter: 'Filter',
      all: 'All',
      status: 'Status',
      actions: 'Actions',
      date: 'Date',
      amount: 'Amount',
      currency: 'Currency',
      notes: 'Notes',
      emptyState: 'No records found yet.',
      loading: 'Loading...',
      noResults: 'No matching results found.',
      demoRecord: 'DEMO',
      liveRecord: 'LIVE',
      back: 'Back',
      viewDetails: 'Details',
      addRecord: 'Add Record',
      submit: 'Submit',
      reset: 'Reset',
      role: 'Role',
      member: 'Member',
      owner: 'Owner',
      email: 'Email',
      country: 'Country',
      priority: 'Priority',
      progress: 'Progress',
      deadline: 'Deadline',
      exportJson: 'Export JSON',
      seedDemoToCloud: 'Seed Demo Data to Firestore',
      readOnlyDemoNotice: 'Local demo sandbox: changes stay in this session until you sign in with Google to persist to Firestore.',
    },
    dashboard: {
      welcome: 'Executive Overview',
      subtitle: 'Live operational indicators calculated directly from stored organization records.',
      activeProjects: 'Active Projects',
      totalClients: 'Total Clients',
      activeLeads: 'Active Leads',
      monthlyRevenue: 'Total Income',
      monthlyExpenses: 'Total Expenses',
      netProfit: 'Net Profit',
      outstandingInvoices: 'Outstanding Invoices',
      openTasks: 'Open Tasks',
      pendingRevisions: 'Pending Revisions',
      unreadNotifications: 'Unread Alerts',
      revenueVsExpenses: 'Income vs. Expenses Breakdown',
      recentActivity: 'Recent Audit Activity',
      memberDirectory: 'Member Directory',
      inviteMember: 'Add Member',
      orgProfile: 'Organization Profile',
      systemStatus: 'System Connections',
      pipelineHealth: 'Sales Pipeline Distribution',
    },
    crm: {
      pipeline: 'Pipeline',
      clients: 'Clients',
      services: 'Service Catalog',
      proposals: 'Proposals',
      newLead: 'New Lead',
      newClient: 'New Client',
      newService: 'New Service',
      newProposal: 'New Proposal',
      convertToClient: 'Convert to Client',
      alreadyConverted: 'Converted',
      createProjectFromClient: 'Launch Project',
      stages: {
        new: 'New',
        qualified: 'Qualified',
        discovery: 'Discovery',
        proposal_sent: 'Proposal Sent',
        negotiation: 'Negotiation',
        won: 'Won',
        lost: 'Lost',
      },
    },
    projects: {
      newProject: 'New Project',
      newTask: 'New Task',
      boardView: 'Kanban Board',
      listView: 'List View',
      milestones: 'Milestones',
      revisions: 'Client Revisions',
      addMilestone: 'Add Milestone',
      budget: 'Budget',
      profitability: 'Profitability',
      statuses: {
        planning: 'Planning',
        active: 'Active',
        on_hold: 'On Hold',
        review: 'Review',
        completed: 'Completed',
        archived: 'Archived',
      },
    },
    finance: {
      ledger: 'Transaction Ledger',
      invoices: 'Invoices',
      profitSharing: 'Profit Sharing',
      reports: 'Reports',
      income: 'Income',
      projectExpense: 'Project Expenses',
      overheadExpense: 'Company Overhead',
      grossProfit: 'Gross Profit',
      netProfit: 'Net Profit',
      recordTransaction: 'Record Transaction',
      createInvoice: 'Create Invoice',
      markPaid: 'Mark Paid',
      reverseEntry: 'Create Reversal',
      runSettlement: 'Run Settlement',
      alreadySettled: 'Period already settled for this policy.',
      allocationFormula: 'Deterministic largest-remainder allocation (BigInt integer minor units — zero float drift).',
      immutabilityNotice: 'Posted entries cannot be edited or deleted silently. Corrections must create a reversing entry.',
    },
    aiCouncil: {
      selectAgent: 'Specialized Agents',
      contextDocs: 'Controlled Knowledge Context',
      promptPlaceholder: 'Ask this agent for a structured analysis, risks, or action recommendation...',
      consultAgent: 'Consult Agent',
      generating: 'Analyzing with Gemini...',
      proposals: 'Approval Proposals',
      approve: 'Approve',
      reject: 'Reject',
      sendToProposals: 'Queue Proposal for Review',
      decisionSummary: 'Decision Summary',
      assumptions: 'Assumptions',
      evidence: 'Evidence References',
      risks: 'Risks',
      swot: 'SWOT Analysis',
      recommendations: 'Action Recommendations',
      governanceNotice: 'AI responses are advisory only. Retrieved documents are treated as untrusted data. Mutations require human approval.',
    },
    knowledge: {
      newDoc: 'New Document',
      editor: 'Editor',
      preview: 'Read View',
      versionHistory: 'Version History',
      revisionSummary: 'Revision summary',
      saveVersion: 'Save New Version',
    },
    engineering: {
      newRecord: 'New Record',
      analyzeWithAI: 'Analyze Code with Gemini',
      analyzing: 'Analyzing snippet...',
      analysisResult: 'Code Review Findings',
    },
    qa: {
      testPlans: 'Test Plans',
      bugReports: 'Bug Reports',
      checklists: 'Quality Checklists',
      newPlan: 'New Test Plan',
      newBug: 'Report Bug',
      addTestCase: 'Add Test Case',
      generateCasesAI: 'Draft Cases with AI',
      aiDraftLabel: 'AI Draft (Not Executed)',
      executedLabel: 'Executed',
    },
    research: {
      promptPlayground: 'Prompt Playground',
      nl2sqlSandbox: 'NL2SQL Sandbox',
      experiments: 'Saved Experiments',
      runExperiment: 'Run Experiment',
      runQuery: 'Execute Safe SELECT',
      saveVersion: 'Save Prompt Version',
      sandboxWarning: 'Isolated demo datasets only. Production business records are inaccessible. SELECT-only enforced.',
      systemInstruction: 'System Instruction',
      expectedOutput: 'Expected Output (optional exact-match)',
      exactMatch: 'Exact Match',
    },
    learning: {
      paths: 'Learning Paths',
      newPath: 'New Path',
      lessons: 'Lessons',
      quiz: 'Assessment Quiz',
      submitQuiz: 'Submit Quiz',
      generateExerciseAI: 'Generate Practice Exercise',
      completion: 'Completion',
    },
    worldLogic: {
      isolationNotice: 'Experimental Environment — strictly isolated from Niraspire Labs CRM, projects, and financial records.',
      newWorld: 'New World',
      axioms: 'Axioms',
      resources: 'Resource Systems',
      abilities: 'Abilities',
      simulator: 'Simulator',
      consistencyReport: 'Logical Consistency Report',
      runSimulation: 'Run Simulation',
      addAxiom: 'Add Axiom',
      addResource: 'Add Resource',
      addAbility: 'Add Ability',
      consistent: 'Logically Consistent',
      contradictionsFound: 'Contradictions Detected',
    },
    workspace: {
      channels: 'Channels',
      newChannel: 'New Channel',
      messagePlaceholder: 'Write a message to the team...',
      send: 'Send',
      delivered: 'Persisted',
      realtimeSync: 'Live Channel',
    },
    auth: {
      title: 'Niraspire Nexus',
      subtitle: 'Integrated Technology Studio Operating System for Niraspire Labs.',
      googleHint: 'Sign in with your Google account to access your private Firestore organization workspace with enforced RBAC.',
      emailNotice: 'Note: Google Sign-In is pre-configured. Email/password auth requires enabling in the Firebase Console.',
      demoOptionTitle: 'Explore Niraspire Labs — DEMO',
      demoOptionDesc: 'Preview all 12 connected modules locally with clearly marked sample data before connecting your studio workspace.',
    },
  },
  id: {
    brand: {
      name: 'Niraspire Nexus',
      org: 'Niraspire Labs',
      tagline: 'Jelajahi. Ciptakan. Bercita-cita.',
      demoBadge: 'DATA DEMO',
      liveMode: 'Cloud Terhubung',
      previewMode: 'Sandbox Demo',
    },
    nav: {
      groups: {
        overview: 'Ringkasan',
        business: 'Operasi Bisnis',
        intelligence: 'Intelijen & Rekayasa',
        research: 'Riset & Eksperimen',
      },
      modules: {
        core: { title: 'Nexus Core', short: 'Core', desc: 'Ringkasan eksekutif, anggota, peran, dan log audit' },
        crm: { title: 'Bisnis & CRM', short: 'CRM', desc: 'Prospek, klien, katalog layanan, dan proposal komersial' },
        projects: { title: 'Manajemen Proyek', short: 'Proyek', desc: 'Pelacakan proyek, milestone, tugas Kanban, dan revisi' },
        finance: { title: 'Pusat Keuangan', short: 'Keuangan', desc: 'Buku besar minor-unit, faktur, profitabilitas, dan bagi hasil' },
        ai_council: { title: 'Dewan AI', short: 'Dewan AI', desc: 'Agen Gemini spesialis dengan tata kelola persetujuan manusia' },
        knowledge: { title: 'Basis Pengetahuan', short: 'Pengetahuan', desc: 'SOP berversi, ADR, spesifikasi, dan dokumentasi' },
        engineering: { title: 'Lab Rekayasa', short: 'Rekayasa', desc: 'Catatan arsitektur, snippet, debugging, dan ulasan AI' },
        qa: { title: 'QA & Pengujian', short: 'QA Studio', desc: 'Rencana uji, eksekusi manual, laporan bug, dan checklist' },
        research: { title: 'Lab Riset AI', short: 'Riset', desc: 'Playground prompt, eksperimen model, dan sandbox NL2SQL' },
        learning: { title: 'Pusat Belajar', short: 'Belajar', desc: 'Jalur belajar AI & rekayasa perangkat lunak serta kuis' },
        world_logic: { title: 'Lab Logika Dunia', short: 'Logika Dunia', desc: 'Lingkungan eksperimen fiksi terisolasi dan simulasi' },
        workspace: { title: 'Ruang Tim', short: 'Ruang Tim', desc: 'Kanal diskusi, thread proyek, dan pesan tim' },
      },
    },
    common: {
      search: 'Cari',
      searchPlaceholder: 'Cari proyek, klien, dokumen, bug...',
      notifications: 'Notifikasi',
      markAllRead: 'Tandai dibaca',
      noNotifications: 'Belum ada notifikasi.',
      language: 'Bahasa',
      signInGoogle: 'Masuk dengan Google',
      signOut: 'Keluar',
      enterDemoPreview: 'Buka Organisasi Demo',
      save: 'Simpan',
      cancel: 'Batal',
      create: 'Buat',
      edit: 'Ubah',
      delete: 'Hapus',
      close: 'Tutup',
      filter: 'Filter',
      all: 'Semua',
      status: 'Status',
      actions: 'Aksi',
      date: 'Tanggal',
      amount: 'Jumlah',
      currency: 'Mata Uang',
      notes: 'Catatan',
      emptyState: 'Belum ada catatan.',
      loading: 'Memuat...',
      noResults: 'Tidak ada hasil yang cocok.',
      demoRecord: 'DEMO',
      liveRecord: 'AKTIF',
      back: 'Kembali',
      viewDetails: 'Detail',
      addRecord: 'Tambah Data',
      submit: 'Kirim',
      reset: 'Atur Ulang',
      role: 'Peran',
      member: 'Anggota',
      owner: 'Pemilik',
      email: 'Email',
      country: 'Negara',
      priority: 'Prioritas',
      progress: 'Progres',
      deadline: 'Tenggat',
      exportJson: 'Ekspor JSON',
      seedDemoToCloud: 'Isi Data Demo ke Firestore',
      readOnlyDemoNotice: 'Sandbox demo lokal: perubahan hanya tersimpan pada sesi ini hingga Anda masuk dengan Google.',
    },
    dashboard: {
      welcome: 'Ringkasan Eksekutif',
      subtitle: 'Indikator operasional dihitung langsung dari catatan organisasi yang tersimpan.',
      activeProjects: 'Proyek Aktif',
      totalClients: 'Total Klien',
      activeLeads: 'Prospek Aktif',
      monthlyRevenue: 'Total Pendapatan',
      monthlyExpenses: 'Total Pengeluaran',
      netProfit: 'Laba Bersih',
      outstandingInvoices: 'Faktur Belum Lunas',
      openTasks: 'Tugas Terbuka',
      pendingRevisions: 'Revisi Tertunda',
      unreadNotifications: 'Notifikasi Baru',
      revenueVsExpenses: 'Perbandingan Pendapatan & Pengeluaran',
      recentActivity: 'Aktivitas Audit Terbaru',
      memberDirectory: 'Direktori Anggota',
      inviteMember: 'Tambah Anggota',
      orgProfile: 'Profil Organisasi',
      systemStatus: 'Koneksi Sistem',
      pipelineHealth: 'Distribusi Pipeline Penjualan',
    },
    crm: {
      pipeline: 'Pipeline',
      clients: 'Klien',
      services: 'Katalog Layanan',
      proposals: 'Proposal',
      newLead: 'Prospek Baru',
      newClient: 'Klien Baru',
      newService: 'Layanan Baru',
      newProposal: 'Proposal Baru',
      convertToClient: 'Konversi ke Klien',
      alreadyConverted: 'Terkonversi',
      createProjectFromClient: 'Buat Proyek',
      stages: {
        new: 'Baru',
        qualified: 'Terkualifikasi',
        discovery: 'Eksplorasi',
        proposal_sent: 'Proposal Terkirim',
        negotiation: 'Negosiasi',
        won: 'Menang',
        lost: 'Kalah',
      },
    },
    projects: {
      newProject: 'Proyek Baru',
      newTask: 'Tugas Baru',
      boardView: 'Papan Kanban',
      listView: 'Tampilan Daftar',
      milestones: 'Milestone',
      revisions: 'Revisi Klien',
      addMilestone: 'Tambah Milestone',
      budget: 'Anggaran',
      profitability: 'Profitabilitas',
      statuses: {
        planning: 'Perencanaan',
        active: 'Aktif',
        on_hold: 'Ditunda',
        review: 'Ulasan',
        completed: 'Selesai',
        archived: 'Diarsipkan',
      },
    },
    finance: {
      ledger: 'Buku Transaksi',
      invoices: 'Faktur',
      profitSharing: 'Bagi Hasil',
      reports: 'Laporan',
      income: 'Pendapatan',
      projectExpense: 'Biaya Proyek',
      overheadExpense: 'Overhead Perusahaan',
      grossProfit: 'Laba Kotor',
      netProfit: 'Laba Bersih',
      recordTransaction: 'Catat Transaksi',
      createInvoice: 'Buat Faktur',
      markPaid: 'Tandai Lunas',
      reverseEntry: 'Buat Jurnal Pembalik',
      runSettlement: 'Proses Settlement',
      alreadySettled: 'Periode ini sudah diselesaikan untuk kebijakan tersebut.',
      allocationFormula: 'Distribusi sisa terbesar deterministik (BigInt minor-unit integer — nol selisih pecahan).',
      immutabilityNotice: 'Catatan yang sudah diposting tidak dapat diubah atau dihapus diam-diam. Gunakan jurnal pembalik.',
    },
    aiCouncil: {
      selectAgent: 'Agen Spesialis',
      contextDocs: 'Konteks Pengetahuan Terkontrol',
      promptPlaceholder: 'Minta analisis terstruktur, risiko, atau rekomendasi tindakan...',
      consultAgent: 'Konsultasi Agen',
      generating: 'Menganalisis dengan Gemini...',
      proposals: 'Proposal Persetujuan',
      approve: 'Setujui',
      reject: 'Tolak',
      sendToProposals: 'Ajukan Proposal untuk Tinjauan',
      decisionSummary: 'Ringkasan Keputusan',
      assumptions: 'Asumsi',
      evidence: 'Referensi Bukti',
      risks: 'Risiko',
      swot: 'Analisis SWOT',
      recommendations: 'Rekomendasi Tindakan',
      governanceNotice: 'Respons AI bersifat saran. Dokumen diperlakukan sebagai data tak tepercaya. Perubahan memerlukan persetujuan manusia.',
    },
    knowledge: {
      newDoc: 'Dokumen Baru',
      editor: 'Editor',
      preview: 'Mode Baca',
      versionHistory: 'Riwayat Versi',
      revisionSummary: 'Ringkasan revisi',
      saveVersion: 'Simpan Versi Baru',
    },
    engineering: {
      newRecord: 'Catatan Baru',
      analyzeWithAI: 'Analisis Kode dengan Gemini',
      analyzing: 'Menganalisis kode...',
      analysisResult: 'Temuan Ulasan Kode',
    },
    qa: {
      testPlans: 'Rencana Uji',
      bugReports: 'Laporan Bug',
      checklists: 'Checklist Kualitas',
      newPlan: 'Rencana Uji Baru',
      newBug: 'Laporkan Bug',
      addTestCase: 'Tambah Kasus Uji',
      generateCasesAI: 'Buat Draf Kasus dengan AI',
      aiDraftLabel: 'Draf AI (Belum Dieksekusi)',
      executedLabel: 'Dieksekusi',
    },
    research: {
      promptPlayground: 'Playground Prompt',
      nl2sqlSandbox: 'Sandbox NL2SQL',
      experiments: 'Eksperimen Tersimpan',
      runExperiment: 'Jalankan Eksperimen',
      runQuery: 'Jalankan SELECT Aman',
      saveVersion: 'Simpan Versi Prompt',
      sandboxWarning: 'Hanya dataset demo terisolasi. Data bisnis produksi tidak dapat diakses. Hanya SELECT yang diizinkan.',
      systemInstruction: 'Instruksi Sistem',
      expectedOutput: 'Output yang Diharapkan (exact-match opsional)',
      exactMatch: 'Cocok Persis',
    },
    learning: {
      paths: 'Jalur Belajar',
      newPath: 'Jalur Baru',
      lessons: 'Materi',
      quiz: 'Kuis Evaluasi',
      submitQuiz: 'Kirim Jawaban',
      generateExerciseAI: 'Buat Latihan Praktik',
      completion: 'Penyelesaian',
    },
    worldLogic: {
      isolationNotice: 'Lingkungan Eksperimental — terisolasi sepenuhnya dari CRM, proyek, dan keuangan Niraspire Labs.',
      newWorld: 'Dunia Baru',
      axioms: 'Aksioma',
      resources: 'Sistem Sumber Daya',
      abilities: 'Kemampuan',
      simulator: 'Simulator',
      consistencyReport: 'Laporan Konsistensi Logika',
      runSimulation: 'Jalankan Simulasi',
      addAxiom: 'Tambah Aksioma',
      addResource: 'Tambah Sumber Daya',
      addAbility: 'Tambah Kemampuan',
      consistent: 'Konsisten Secara Logis',
      contradictionsFound: 'Kontradiksi Terdeteksi',
    },
    workspace: {
      channels: 'Kanal',
      newChannel: 'Kanal Baru',
      messagePlaceholder: 'Tulis pesan untuk tim...',
      send: 'Kirim',
      delivered: 'Tersimpan',
      realtimeSync: 'Kanal Langsung',
    },
    auth: {
      title: 'Niraspire Nexus',
      subtitle: 'Sistem Operasi Studio Teknologi Terpadu untuk Niraspire Labs.',
      googleHint: 'Masuk dengan akun Google Anda untuk mengakses ruang kerja Firestore privat dengan RBAC.',
      emailNotice: 'Catatan: Google Sign-In telah dikonfigurasi. Autentikasi email/kata sandi memerlukan pengaktifan di Firebase Console.',
      demoOptionTitle: 'Jelajahi Niraspire Labs — DEMO',
      demoOptionDesc: 'Pratinjau seluruh 12 modul secara lokal dengan data sampel berlabel jelas.',
    },
  },
};

export function formatLocaleDate(iso: string, language: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(language === 'id' ? 'id-ID' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}
