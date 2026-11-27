import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  FileText,
  Hash,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  X
} from 'lucide-react';
import { apiFetch, resourceDocument } from '../../../services/apiFetch';

// Danh sách gợi ý tìm kiếm phổ biến
const POPULAR_SUGGESTIONS = [
  'Đề thi CMU-SE450',
  'Tài liệu CSDL',
  'Cấu trúc dữ liệu & giải thuật',
  'Đề cương Lập trình web',
  'Slide bài giảng Hệ điều hành',
  '#CMU-SE450',
  '#CSDL',
  '#CS311',
  '#LDT'
];

// Danh sách mã môn học chuẩn Đại học Duy Tân (dùng khi API chưa sẵn sàng hoặc offline)
const DEFAULT_SUBJECTS = [
  { code: 'CMU-SE450', title: 'Thiết kế Kiến trúc Phần mềm (Capstone 1)', teacher: 'TS. Trần Văn Nam' },
  { code: 'CSDL', title: 'Cơ sở dữ liệu nâng cao & SQL Server', teacher: 'ThS. Nguyễn Thị Thu' },
  { code: 'LDT', title: 'Logic và Đại số tuyến tính', teacher: 'TS. Lê Hoàng Mai' },
  { code: 'CS311', title: 'Cấu trúc dữ liệu và Giải thuật', teacher: 'TS. Đặng Quốc Bảo' },
  { code: 'IS301', title: 'Phân tích và Thiết kế hệ thống thông tin', teacher: 'ThS. Phạm Minh Tuấn' },
  { code: 'SWE302', title: 'Kiểm thử phần mềm và Đảm bảo chất lượng (QA/QC)', teacher: 'ThS. Hoàng Văn Đức' },
  { code: 'NET101', title: 'Mạng máy tính & Truyền thông dữ liệu', teacher: 'TS. Vũ Đình Khoa' },
  { code: 'WEB201', title: 'Lập trình ứng dụng Web Fullstack', teacher: 'ThS. Bùi Thế Anh' },
  { code: 'POS351', title: 'Hệ điều hành & Hệ thống nhúng', teacher: 'TS. Nguyễn Hữu Dũng' },
  { code: 'MTH101', title: 'Giải tích 1 cho CNTT', teacher: 'TS. Phan Thanh Tùng' },
  { code: 'ENG166', title: 'Tiếng Anh chuyên ngành CNTT 1', teacher: 'ThS. Lê Kim Ngân' }
];

// Danh sách tài liệu mẫu học thuật phong phú
const DEFAULT_DOCUMENTS = [
  {
    id: 301,
    title: 'Giáo trình Thiết kế Kiến trúc Phần mềm & Mẫu thiết kế (Design Patterns)',
    subjectCode: 'CMU-SE450',
    category: 'Giáo trình',
    format: 'PDF',
    size: '4.2 MB',
    author: 'TS. Trần Văn Nam',
    tags: ['DesignPatterns', 'CleanArchitecture', 'SE450'],
    description: 'Chi tiết 23 mẫu thiết kế GoF, Clean Architecture và nguyên lý SOLID trong dự án thực tế.'
  },
  {
    id: 302,
    title: 'Tài liệu hướng dẫn thực hành Kiến trúc Microservices & Clean Architecture',
    subjectCode: 'CMU-SE450',
    category: 'Tài liệu thực hành',
    format: 'PDF',
    size: '3.1 MB',
    author: 'TS. Trần Văn Nam',
    tags: ['Microservices', 'Docker', 'DDD'],
    description: 'Thiết kế hệ thống chịu tải cao, Domain-Driven Design và kiến trúc dịch vụ phân tán.'
  },
  {
    id: 303,
    title: 'Bộ đề thi mẫu Cơ sở dữ liệu và bài tập thực hành truy vấn SQL Server',
    subjectCode: 'CSDL',
    category: 'Đề thi mẫu',
    format: 'PDF',
    size: '2.8 MB',
    author: 'ThS. Nguyễn Thị Thu',
    tags: ['SQL', 'Database', 'DeThi'],
    description: 'Tổng hợp đề thi các kỳ trước kèm đáp án giải thích chi tiết, bài tập chuẩn hóa và tối ưu chỉ mục Index.'
  },
  {
    id: 304,
    title: 'Slide bài giảng Cấu trúc dữ liệu và Giải thuật (C/C++)',
    subjectCode: 'CS311',
    category: 'Slide bài giảng',
    format: 'PDF',
    size: '5.6 MB',
    author: 'TS. Đặng Quốc Bảo',
    tags: ['Algorithms', 'DataStructures', 'Tree', 'Graph'],
    description: 'Toàn bộ bài giảng từ cơ bản đến nâng cao: Cây nhị phân, Đồ thị, Quy hoạch động, B-Tree.'
  },
  {
    id: 305,
    title: 'Đề cương chi tiết và tài liệu ôn tập Phân tích thiết kế hệ thống',
    subjectCode: 'IS301',
    category: 'Đề cương',
    format: 'PDF',
    size: '1.9 MB',
    author: 'ThS. Phạm Minh Tuấn',
    tags: ['UML', 'OOAD', 'DeCuong'],
    description: 'Hệ thống hóa sơ đồ Use Case, Class Diagram, Sequence Diagram phục vụ thi vấn đáp.'
  },
  {
    id: 306,
    title: 'Tổng hợp đề thi cuối kỳ Mạng máy tính & Hướng dẫn giải chi tiết',
    subjectCode: 'NET101',
    category: 'Đề thi mẫu',
    format: 'PDF',
    size: '2.4 MB',
    author: 'TS. Vũ Đình Khoa',
    tags: ['Networking', 'TCP/IP', 'Subnet'],
    description: 'Bộ câu hỏi trắc nghiệm và tự luận chia mạng con (Subnetting), mô hình OSI và giao thức định tuyến.'
  },
  {
    id: 307,
    title: 'Tài liệu hướng dẫn thực hành Lập trình Web Fullstack với React & Spring Boot',
    subjectCode: 'WEB201',
    category: 'Giáo trình',
    format: 'PDF',
    size: '6.0 MB',
    author: 'ThS. Bùi Thế Anh',
    tags: ['React', 'SpringBoot', 'RESTful'],
    description: 'Xây dựng ứng dụng full-stack từ cấu trúc components, state management đến bảo mật JWT API.'
  },
  {
    id: 308,
    title: 'Giáo trình Hệ điều hành & Kiến trúc máy tính hiện đại',
    subjectCode: 'POS351',
    category: 'Giáo trình',
    format: 'PDF',
    size: '3.7 MB',
    author: 'TS. Nguyễn Hữu Dũng',
    tags: ['OS', 'Process', 'MemoryManagement'],
    description: 'Quản lý tiến trình, luồng, đồng bộ hóa (Semaphore/Mutex), bộ nhớ ảo và thuật toán phân trang.'
  }
];

const STORAGE_KEY = 'saf_search_history';

/**
 * Hàm highlight các từ khóa khớp với nội dung người dùng gõ
 */
function highlightMatch(text, rawQuery) {
  if (!text) return '';
  if (!rawQuery || !rawQuery.trim()) return text;

  // Loại bỏ tiền tố # để lấy từ khóa tìm kiếm thực tế
  const cleanKeyword = rawQuery.trim().replace(/^#+/, '').trim();
  if (!cleanKeyword) return text;

  // Thoát ký tự đặc biệt trong regex
  const escaped = cleanKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = String(text).split(regex);

  return parts.map((part, index) => {
    if (regex.test(part)) {
      return (
        <mark
          key={index}
          className="bg-amber-400/25 text-amber-300 font-bold px-0.5 rounded"
        >
          {part}
        </mark>
      );
    }
    return part;
  });
}

export default function SearchBar({
  searchQuery = '',
  setSearchQuery,
  onOpenOcrModal,
  setActiveTab
}) {
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const inputId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [apiDocuments, setApiDocuments] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  // Tải danh sách môn học từ API backend
  useEffect(() => {
    let active = true;
    apiFetch('/api/subjects')
      .then((res) => {
        if (!res.ok) throw new Error('Không tải được môn học');
        return res.json();
      })
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          // Gộp môn học từ API với danh sách mặc định (loại trừ trùng lặp mã code)
          const map = new Map();
          DEFAULT_SUBJECTS.forEach((s) => map.set(s.code.toUpperCase(), s));
          data.forEach((s) => map.set(s.code.toUpperCase(), s));
          setSubjects(Array.from(map.values()));
        }
      })
      .catch(() => {
        // Giữ danh sách mặc định nếu API lỗi
      });

    return () => {
      active = false;
    };
  }, []);

  // Truy vấn tài liệu liên quan từ API backend khi người dùng gõ từ khóa
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setIsLoadingDocs(true);
      try {
        const query = new URLSearchParams({
          keyword: trimmed,
          page: '0',
          size: '15'
        });
        const res = await apiFetch(`/api/v1/resources?${query}`);
        if (res.ok) {
          const items = await res.json();
          if (active && Array.isArray(items)) {
            setApiDocuments(items.map(resourceDocument));
          }
        }
      } catch {
        // Bỏ qua lỗi mạng
      } finally {
        if (active) setIsLoadingDocs(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Lưu lịch sử tìm kiếm vào localStorage
  const saveHistory = useCallback((newHistory) => {
    setHistory(newHistory);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
    } catch {}
  }, []);

  const addToHistory = useCallback(
    (text) => {
      const clean = text.trim();
      if (!clean) return;
      const updated = [clean, ...history.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      saveHistory(updated);
    },
    [history, saveHistory]
  );

  const removeHistoryItem = useCallback(
    (event, itemToRemove) => {
      event.stopPropagation();
      const updated = history.filter((item) => item !== itemToRemove);
      saveHistory(updated);
    },
    [history, saveHistory]
  );

  const clearAllHistory = useCallback(
    (event) => {
      event.stopPropagation();
      saveHistory([]);
    },
    [saveHistory]
  );

  // Phân tích trạng thái đầu vào
  const trimmedQuery = searchQuery.trim();
  const isHashTrigger = trimmedQuery.startsWith('#');
  const isNormalText = trimmedQuery.length > 0 && !isHashTrigger;
  const isEmpty = trimmedQuery.length === 0;

  // Lọc danh sách mã môn học (Trường hợp 2: Gõ ký tự #)
  const filteredSubjects = useMemo(() => {
    if (!isHashTrigger) return [];
    const hashKeyword = trimmedQuery.slice(1).trim().toLowerCase();
    if (!hashKeyword) return subjects;

    return subjects.filter((s) => {
      const matchCode = (s.code || '').toLowerCase().includes(hashKeyword);
      const matchTitle = (s.title || '').toLowerCase().includes(hashKeyword);
      return matchCode || matchTitle;
    });
  }, [isHashTrigger, trimmedQuery, subjects]);

  // Danh sách tài liệu liên quan (Trường hợp 1: Gõ chữ cái/từ khóa thông thường)
  const filteredDocuments = useMemo(() => {
    if (!isNormalText) return [];
    const keyword = trimmedQuery.toLowerCase();

    // Lọc tài liệu mặc định
    const defaultMatches = DEFAULT_DOCUMENTS.filter((doc) => {
      const matchTitle = (doc.title || '').toLowerCase().includes(keyword);
      const matchSubject = (doc.subjectCode || '').toLowerCase().includes(keyword);
      const matchCategory = (doc.category || '').toLowerCase().includes(keyword);
      const matchDesc = (doc.description || '').toLowerCase().includes(keyword);
      const matchTags = Array.isArray(doc.tags) && doc.tags.some((t) => t.toLowerCase().includes(keyword));
      return matchTitle || matchSubject || matchCategory || matchDesc || matchTags;
    });

    // Gộp với kết quả từ API (tránh trùng id hoặc tiêu đề)
    const map = new Map();
    defaultMatches.forEach((d) => map.set(d.id || d.title, d));
    apiDocuments.forEach((d) => map.set(d.id || d.title, d));

    return Array.from(map.values()).slice(0, 10);
  }, [isNormalText, trimmedQuery, apiDocuments]);

  // Xử lý khi chọn một mục tìm kiếm
  const handleSelectHistoryOrSuggestion = (text) => {
    setSearchQuery?.(text);
    addToHistory(text);
    setIsOpen(false);

    if (text.startsWith('#')) {
      setActiveTab?.('documents');
      window.dispatchEvent(new CustomEvent('saf-filter-subject', { detail: text.replace(/^#+/, '') }));
    } else {
      setActiveTab?.('feed');
    }
  };

  const handleSelectSubject = (subject) => {
    const formatted = `#${subject.code}`;
    setSearchQuery?.(formatted);
    addToHistory(formatted);
    setIsOpen(false);

    setActiveTab?.('documents');
    window.dispatchEvent(new CustomEvent('saf-filter-subject', { detail: subject.code }));
  };

  const handleSelectDocument = (doc) => {
    setSearchQuery?.(doc.title);
    addToHistory(doc.title);
    setIsOpen(false);

    setActiveTab?.('documents');
    window.dispatchEvent(new CustomEvent('saf-select-document', { detail: doc }));
    window.dispatchEvent(new CustomEvent('saf-open-pdf', { detail: doc }));
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
    } else if (event.key === 'Enter') {
      if (trimmedQuery) {
        addToHistory(trimmedQuery);
        setIsOpen(false);
        if (isHashTrigger) {
          setActiveTab?.('documents');
          window.dispatchEvent(new CustomEvent('saf-filter-subject', { detail: trimmedQuery.replace(/^#+/, '') }));
        }
      }
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Ô tìm kiếm chính */}
      <div className="relative flex items-center">
        <label htmlFor={inputId} className="absolute left-3.5 text-slate-400 pointer-events-none">
          <Search size={18} />
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          className="w-full pl-10 pr-20 py-2 bg-slate-800/80 hover:bg-slate-800 focus:bg-slate-900 text-white placeholder-slate-400 text-sm rounded-full border border-slate-700/80 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-all shadow-inner"
          placeholder="Tìm kiếm câu hỏi, bài viết, tài liệu, mã môn..."
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery?.(event.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />

        {/* Nút xóa nhanh từ khóa (nếu có nội dung) */}
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery?.('');
              inputRef.current?.focus();
            }}
            className="absolute right-10 p-1 text-slate-400 hover:text-white rounded-full transition-colors cursor-pointer"
            title="Xóa tìm kiếm"
            aria-label="Xóa tìm kiếm"
          >
            <X size={15} />
          </button>
        )}

        {/* Nút tìm kiếm & Quét đề bài bằng ảnh OCR */}
        <button
          type="button"
          onClick={onOpenOcrModal}
          title="Tìm kiếm & Quét đề bài bằng ảnh OCR"
          aria-label="Tìm kiếm & Quét đề bài bằng ảnh OCR"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-8 items-center justify-center bg-[#C8102E] hover:bg-[#a50d26] text-white rounded-full transition-colors shadow-sm cursor-pointer"
        >
          <Camera size={14} className="stroke-[2.2]" />
        </button>
      </div>

      {/* KHUNG DROPDOWN ĐỀ XUẤT THÔNG MINH */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#0B1E32]/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-slate-700/80 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 text-left">
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/80 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
            {/* TRƯỜNG HỢP 0: KHI CLICK / FOCUS VÀO Ô TÌM KIẾM (CHƯA GÕ NỘI DUNG) */}
            {isEmpty && (
              <div className="p-3.5 space-y-4">
                {/* 1. Lịch sử tìm kiếm */}
                {history.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between pb-2 mb-1 px-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                        <Clock size={13} className="text-blue-400" />
                        <span>Lịch sử tìm kiếm</span>
                      </div>
                      <button
                        type="button"
                        onClick={clearAllHistory}
                        className="text-[11px] text-slate-400 hover:text-red-400 transition-colors cursor-pointer flex items-center gap-1 font-medium"
                      >
                        <Trash2 size={12} />
                        <span>Xóa tất cả</span>
                      </button>
                    </div>

                    <div className="space-y-0.5">
                      {history.map((item, idx) => (
                        <div
                          key={`hist-${idx}`}
                          onClick={() => handleSelectHistoryOrSuggestion(item)}
                          className="group flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800/90 hover:text-white transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Clock size={13} className="text-slate-500 group-hover:text-blue-400 shrink-0" />
                            <span className="truncate">{item}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => removeHistoryItem(e, item)}
                            className="text-slate-500 hover:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-all rounded hover:bg-slate-700/50"
                            title="Xóa mục này"
                            aria-label={`Xóa ${item} khỏi lịch sử`}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Gợi ý tìm kiếm phổ biến */}
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 pb-2 mb-1 px-1">
                    <TrendingUp size={13} className="text-amber-400" />
                    <span>Gợi ý tìm kiếm phổ biến</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {POPULAR_SUGGESTIONS.map((sug, idx) => {
                      const isTag = sug.startsWith('#');
                      return (
                        <button
                          key={`sug-${idx}`}
                          type="button"
                          onClick={() => handleSelectHistoryOrSuggestion(sug)}
                          className={`text-xs px-3 py-1.5 rounded-full transition-all flex items-center gap-1 cursor-pointer font-medium ${
                            isTag
                              ? 'bg-cyan-950/70 border border-cyan-800/60 text-cyan-300 hover:bg-cyan-900/80 hover:border-cyan-600'
                              : 'bg-slate-800/80 border border-slate-700/70 text-slate-200 hover:bg-slate-750 hover:text-white hover:border-blue-500/50'
                          }`}
                        >
                          {isTag ? <Hash size={12} className="text-cyan-400" /> : <Sparkles size={11} className="text-amber-400" />}
                          <span>{sug}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TRƯỜNG HỢP 2: GÕ KÝ TỰ "#" ĐẦU TIÊN -> KÍCH HOẠT BỘ LỌC MÃ MÔN HỌC */}
            {isHashTrigger && (
              <div className="p-3">
                <div className="px-2 py-1.5 mb-2 flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 font-bold text-xs">
                      #
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                      Mã môn học khuyến nghị
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {filteredSubjects.length} môn học
                  </span>
                </div>

                {filteredSubjects.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Không tìm thấy mã môn học nào phù hợp với &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filteredSubjects.map((sub) => (
                      <div
                        key={sub.code}
                        onClick={() => handleSelectSubject(sub)}
                        className="group flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-800/90 transition-all cursor-pointer border border-transparent hover:border-cyan-900/50"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 shrink-0 group-hover:bg-cyan-900 group-hover:scale-105 transition-all">
                            <Hash size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-cyan-400">
                                #{highlightMatch(sub.code, searchQuery)}
                              </span>
                              {sub.teacher && (
                                <span className="text-[10px] text-slate-400 hidden sm:inline">
                                  • {sub.teacher}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-300 truncate">
                              {highlightMatch(sub.title, searchQuery)}
                            </p>
                          </div>
                        </div>

                        <span className="text-[11px] text-cyan-400/80 group-hover:text-cyan-300 opacity-0 group-hover:opacity-100 transition-opacity font-medium shrink-0 ml-2">
                          Xem môn →
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TRƯỜNG HỢP 1: GÕ CHỮ CÁI/TỪ KHÓA THÔNG THƯỜNG -> TRUY VẤN TÀI LIỆU LIÊN QUAN */}
            {isNormalText && (
              <div className="p-3">
                <div className="px-2 py-1.5 mb-2 flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <FileText size={14} className="text-blue-400" />
                    <span>Tài liệu liên quan</span>
                  </div>
                  {isLoadingDocs ? (
                    <span className="text-[11px] text-blue-400 animate-pulse">Đang tìm...</span>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {filteredDocuments.length} tài liệu
                    </span>
                  )}
                </div>

                {filteredDocuments.length === 0 && !isLoadingDocs ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Không tìm thấy tài liệu phù hợp với &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filteredDocuments.map((doc, idx) => (
                      <div
                        key={doc.id || idx}
                        onClick={() => handleSelectDocument(doc)}
                        className="group flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800/90 transition-all cursor-pointer border border-transparent hover:border-blue-900/50"
                      >
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-950/70 text-blue-400 border border-blue-800/50 shrink-0 group-hover:bg-blue-900 group-hover:scale-105 transition-all mt-0.5">
                          <FileText size={16} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-100 line-clamp-2 leading-relaxed group-hover:text-blue-200 transition-colors">
                            {highlightMatch(doc.title, searchQuery)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5">
                            {doc.subjectCode && (
                              <span className="text-[10px] font-bold text-cyan-400 bg-cyan-950/80 border border-cyan-800/50 px-1.5 py-0.5 rounded">
                                #{highlightMatch(doc.subjectCode, searchQuery)}
                              </span>
                            )}
                            {doc.category && (
                              <span className="text-[10px] text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700/60">
                                {doc.category}
                              </span>
                            )}
                            {doc.size && (
                              <span className="text-[10px] text-slate-400">
                                {doc.size}
                              </span>
                            )}
                            {doc.format && (
                              <span className="text-[9px] font-bold text-amber-400 bg-amber-950/60 border border-amber-800/50 px-1 py-0.5 rounded uppercase">
                                {doc.format}
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="text-[11px] text-blue-400 group-hover:text-blue-300 opacity-0 group-hover:opacity-100 transition-opacity font-medium shrink-0 ml-2 self-center">
                          Mở tài liệu →
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
