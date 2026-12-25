import * as XLSX from 'xlsx';

export interface ParsedLeadRow {
  personName: string;
  companyName?: string;
  email?: string;
  phone: string;
  whatsapp?: string;
  city?: string;
  country: string;
  requiredService: string;
  estimatedBudget: number;
  source: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  notes?: string;
  isDuplicate?: boolean;
  duplicateReason?: string;
}

const normalizeKey = (k: string): string => k.toLowerCase().replace(/[^a-z0-9]/g, '');

const pickField = (
  row: Record<string, unknown>,
  aliases: string[],
  containsKeywords: string[] = [],
  excludeKeywords: string[] = []
): string => {
  const entries = Object.entries(row);

  for (const alias of aliases) {
    const normAlias = normalizeKey(alias);
    const match = entries.find(([k]) => normalizeKey(k) === normAlias);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return String(match[1]).trim();
    }
  }

  for (const kw of containsKeywords) {
    const match = entries.find(([k, v]) => {
      const nk = normalizeKey(k);
      if (excludeKeywords.some((ex) => nk.includes(ex))) return false;
      return nk.includes(kw) && v !== undefined && v !== null && String(v).trim() !== '';
    });
    if (match) {
      return String(match[1]).trim();
    }
  }

  return '';
};

const pickPhoneField = (row: Record<string, unknown>): string => {
  const phoneRegex = /\+?\d[\d\s()-]{6,}\d/;
  const entries = Object.entries(row);

  // 1. Exact phone/mobile header aliases
  const exactAliases = [
    'phone',
    'mobile',
    'mobilenumber',
    'phonenumber',
    'contactnumber',
    'tel',
    'telephone',
    'cell',
  ];
  for (const alias of exactAliases) {
    const match = entries.find(([k]) => normalizeKey(k) === alias);
    if (match && phoneRegex.test(String(match[1] ?? ''))) {
      return String(match[1]).trim();
    }
  }

  // 2. Any header containing phone/mobile/contact/whatsapp whose value actually has digits
  for (const [k, v] of entries) {
    const nk = normalizeKey(k);
    if (
      (nk.includes('phone') || nk.includes('mobile') || nk.includes('tel') || nk.includes('whatsapp') || nk.includes('contact')) &&
      phoneRegex.test(String(v ?? ''))
    ) {
      return String(v).trim();
    }
  }

  // 3. Fallback: scan any cell for a phone number (excluding PIN/zip codes of <=6 digits)
  for (const [k, v] of entries) {
    const nk = normalizeKey(k);
    if (nk.includes('pin') || nk.includes('zip') || nk.includes('code')) continue;
    const str = String(v ?? '').trim();
    if (/^\+?\d[\d\s()-]{8,16}\d$/.test(str)) {
      return str;
    }
  }

  return '';
};

const parseBudget = (raw: string): number => {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
};

const normalizePriority = (raw: string): 'Low' | 'Medium' | 'High' | 'Urgent' => {
  const v = raw.toLowerCase();
  if (v.includes('urgent')) return 'Urgent';
  if (v.includes('high')) return 'High';
  if (v.includes('low')) return 'Low';
  return 'Medium';
};

const mapRecordToLead = (row: Record<string, unknown>): ParsedLeadRow | null => {
  const personName = pickField(
    row,
    ['personName', 'name', 'fullName', 'contactName', 'leadName', 'clientName', 'customerName'],
    ['store', 'pharmacy', 'shop', 'business', 'clinic', 'firm', 'company', 'name', 'title'],
    ['website', 'file', 'sheet', 'username', 'evidence']
  );
  const companyName =
    pickField(
      row,
      ['companyName', 'company', 'organization', 'org', 'business', 'firm'],
      ['store', 'pharmacy', 'shop', 'business', 'clinic', 'company'],
      ['website', 'evidence']
    ) || undefined;

  const phone = pickPhoneField(row);
  const email = pickField(row, ['email', 'emailAddress', 'mail'], ['email', 'mail']).toLowerCase();

  // Require at least a valid name, phone, or email
  if (!personName && !phone && !email) return null;

  const address = pickField(row, ['address', 'fullAddress'], ['address']);
  const city = pickField(row, ['city', 'location', 'town'], ['city', 'town']);
  const rawNotes = pickField(row, ['notes', 'note', 'remarks', 'comments', 'description']);
  const screening = pickField(row, ['websiteScreening', 'screening', 'websiteSearch']);
  const directory = pickField(row, ['additionalDirectory', 'directory']);
  const pinCode = pickField(row, ['pinCode', 'pin', 'pincode', 'zip']);

  const noteParts = [
    rawNotes,
    address ? `Address: ${address}` : '',
    pinCode ? `PIN: ${pinCode}` : '',
    screening ? `Website: ${screening}` : '',
    directory ? `Directory: ${directory}` : '',
  ].filter(Boolean);

  return {
    personName: personName || companyName || (email ? email.split('@')[0] : phone),
    companyName: companyName || (personName ? personName : undefined),
    email: email || undefined,
    phone: phone || 'Not Provided',
    whatsapp: phone || undefined,
    city: city || undefined,
    country: pickField(row, ['country', 'nation']) || 'India',
    requiredService:
      pickField(row, ['requiredService', 'service', 'requirement', 'category', 'projectType']) ||
      'Website Development',
    estimatedBudget: parseBudget(
      pickField(row, ['estimatedBudget', 'budget', 'amount', 'value', 'price'])
    ),
    source:
      pickField(row, ['source', 'leadSource', 'channel', 'origin']) ||
      (directory ? 'Other' : 'Google Business'),
    priority: normalizePriority(pickField(row, ['priority', 'urgency'])),
    notes: noteParts.length ? noteParts.join(' | ') : undefined,
  };
};

const HEADER_KEYWORDS = [
  'name',
  'store',
  'pharmacy',
  'shop',
  'business',
  'company',
  'mobile',
  'phone',
  'contact',
  'email',
  'mail',
  'address',
  'city',
  'whatsapp',
  'service',
  'budget',
  'notes',
  'status',
];

const sheetToObjectsSmart = (sheet: XLSX.WorkSheet): Record<string, unknown>[] => {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (!matrix.length) return [];

  // Find the header row within the first 25 rows that has the highest keyword match score
  let bestRowIdx = 0;
  let bestScore = -1;

  const scanLimit = Math.min(matrix.length, 25);
  for (let i = 0; i < scanLimit; i++) {
    const row = matrix[i] || [];
    const nonEmptyCells = row.filter((c) => String(c ?? '').trim() !== '');
    if (nonEmptyCells.length < 2) continue;

    let score = 0;
    for (const cell of nonEmptyCells) {
      const text = String(cell).toLowerCase();
      if (HEADER_KEYWORDS.some((kw) => text.includes(kw))) {
        score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = i;
    }
  }

  const headers = (matrix[bestRowIdx] || []).map((h, idx) => {
    const str = String(h ?? '').trim();
    return str || `Column_${idx + 1}`;
  });

  const objects: Record<string, unknown>[] = [];
  for (let r = bestRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const hasValue = row.some((c) => String(c ?? '').trim() !== '');
    if (!hasValue) continue;

    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] ?? '';
    }
    objects.push(obj);
  }

  return objects;
};

const parsePlainTextLeads = (text: string): ParsedLeadRow[] => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (!lines.length) return [];

  const hasKeyValue = lines.some((l) => /^(name|full name|email|phone|mobile|company)\s*:/i.test(l));
  if (hasKeyValue) {
    const blocks: Record<string, unknown>[] = [];
    let current: Record<string, unknown> = {};
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        if (Object.keys(current).length > 0) {
          blocks.push(current);
          current = {};
        }
        continue;
      }
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const key = line.slice(0, colonIdx).trim();
        const val = line.slice(colonIdx + 1).trim();
        if (normalizeKey(key) === 'name' && Object.keys(current).length > 0 && current.name) {
          blocks.push(current);
          current = {};
        }
        current[key] = val;
      }
    }
    if (Object.keys(current).length > 0) blocks.push(current);
    return blocks.map(mapRecordToLead).filter((x): x is ParsedLeadRow => Boolean(x));
  }

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const phoneRegex = /(\+?\d[\d\s-]{7,15}\d)/;
  const results: ParsedLeadRow[] = [];

  for (const line of lines) {
    const emailMatch = line.match(emailRegex);
    const phoneMatch = line.match(phoneRegex);
    if (!emailMatch && !phoneMatch) continue;

    let remaining = line;
    if (emailMatch) remaining = remaining.replace(emailMatch[0], '');
    if (phoneMatch) remaining = remaining.replace(phoneMatch[0], '');
    const cleanName = remaining.replace(/[,;|/\t-]+/g, ' ').trim();

    results.push({
      personName: cleanName || (emailMatch ? emailMatch[0].split('@')[0] : phoneMatch![0]),
      email: emailMatch ? emailMatch[0].toLowerCase() : undefined,
      phone: phoneMatch ? phoneMatch[0].trim() : 'Not Provided',
      country: 'India',
      requiredService: 'Website Development',
      estimatedBudget: 0,
      source: 'Other',
      priority: 'Medium',
    });
  }

  return results;
};

export const parseLeadFile = (buffer: Buffer, originalName: string, mimeType: string): ParsedLeadRow[] => {
  const ext = originalName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'json' || mimeType.includes('json')) {
    const parsed = JSON.parse(buffer.toString('utf8'));
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.leads)
      ? parsed.leads
      : Array.isArray(parsed?.data)
      ? parsed.data
      : [parsed];
    return arr
      .filter((r: unknown) => r && typeof r === 'object')
      .map((r: Record<string, unknown>) => mapRecordToLead(r))
      .filter((x: ParsedLeadRow | null): x is ParsedLeadRow => Boolean(x));
  }

  if (ext === 'txt' || mimeType === 'text/plain') {
    const text = buffer.toString('utf8');
    const firstLine = text.split(/\r?\n/)[0] || '';
    if (
      (firstLine.includes(',') || firstLine.includes('\t')) &&
      /(name|email|phone|mobile|company|store)/i.test(firstLine)
    ) {
      const wb = XLSX.read(text, { type: 'string' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = sheetToObjectsSmart(sheet);
      const mapped = rows.map(mapRecordToLead).filter((x): x is ParsedLeadRow => Boolean(x));
      if (mapped.length > 0) return mapped;
    }
    return parsePlainTextLeads(text);
  }

  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rows = sheetToObjectsSmart(sheet);
  return rows.map(mapRecordToLead).filter((x): x is ParsedLeadRow => Boolean(x));
};
