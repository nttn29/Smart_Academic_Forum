import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ClipboardPaste,
  Clock3,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X
} from 'lucide-react';
import {
  clearAllOcrHistory,
  deleteOcrScan,
  extractTextFromImage,
  getStudentOcrHistory,
  searchSimilarQuestions,
  toggleFavoriteOcr
} from '../../../services/studentOcrApi';
import OcrMatchResults from './OcrMatchResults';
import OcrTextEditor from './OcrTextEditor';

const HISTORY_LIMIT = 10;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const historyKey = () => {
  try {
    const role = sessionStorage.getItem('saf-auth-role');
    const key = role === 'lecturer' ? 'saf-account-profile' : 'saf-student-profile';
    const profile = JSON.parse(sessionStorage.getItem(key) || 'null');
    return `saf-ocr-history-${profile?.studentId || profile?.code || profile?.username || 'member'}`;
  } catch {
    return 'saf-ocr-history-member';
  }
};

const readHistory = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(historyKey()) || '[]');
    if (!Array.isArray(parsed)) return [];
    // Filter out dead blob: URLs saved by older versions
    return parsed.map((item) => ({
      ...item,
      imageUrl: typeof item.imageUrl === 'string' && item.imageUrl.startsWith('blob:') ? '' : (item.imageUrl || '')
    }));
  } catch {
    return [];
  }
};

function writeLocalHistory(items) {
  try {
    localStorage.setItem(historyKey(), JSON.stringify(items.slice(0, HISTORY_LIMIT)));
    return true;
  } catch {
    try {
      // If quota exceeded, strip images from localStorage fallback
      const slim = items.slice(0, HISTORY_LIMIT).map((item) => ({ ...item, imageUrl: '' }));
      localStorage.setItem(historyKey(), JSON.stringify(slim));
      return true;
    } catch {
      return false;
    }
  }
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không thể đọc tệp ảnh này.'));
    };
    img.src = url;
  });
}

/**
 * Chuẩn hóa ảnh trước khi gửi lên server:
 * - Chuyển WEBP (Java ImageIO không hỗ trợ) hoặc ảnh quá lớn (>2200px) sang PNG rõ nét trên nền trắng.
 */
async function prepareImageForUpload(file) {
  try {
    const img = await loadImageElement(file);
    const maxDim = 2200;
    const needsResize = img.naturalWidth > maxDim || img.naturalHeight > maxDim;
    const needsConvert = file.type === 'image/webp' || !file.type;

    if (!needsResize && !needsConvert) {
      return file;
    }

    const scale = needsResize ? Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight) : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return file;
    const baseName = (file.name || 'exercise').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.png`, { type: 'image/png' });
  } catch {
    return file;
  }
}

/**
 * Tạo ảnh thu nhỏ nhẹ (~15-25KB) để lưu lịch sử localStorage không bị đầy bộ nhớ hoặc hỏng link blob:
 */
async function createThumbnailDataUrl(file) {
  try {
    const img = await loadImageElement(file);
    const maxDim = 320;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return '';
  }
}

export default function OcrSnapModal({
  isOpen,
  onClose,
  onOpenPostDetail,
  onOpenPdfDocument,
  onCreatePostFromOcr,
  onShowToast
}) {
  const [extractedText, setExtractedText] = useState('');
  const [detectedSubjectCode, setDetectedSubjectCode] = useState('');
  const [keywords, setKeywords] = useState([]);
  const [activeKeyword, setActiveKeyword] = useState('');
  const [matchedResults, setMatchedResults] = useState(null);
  const [relatedDocuments, setRelatedDocuments] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanWarning, setScanWarning] = useState('');
  const [currentScanId, setCurrentScanId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [ocrDone, setOcrDone] = useState(false);
  const [history, setHistory] = useState(readHistory);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isReviewingHistory, setIsReviewingHistory] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const blobUrlRef = useRef('');

  const setManagedPreviewUrl = useCallback((nextUrl, isBlob = false) => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = '';
    }
    if (isBlob && nextUrl) {
      blobUrlRef.current = nextUrl;
    }
    setPreviewUrl(nextUrl || '');
  }, []);

  useEffect(() => () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = '';
    }
  }, []);

  const loadSelectedImage = useCallback(
    (file) => {
      if (!file) return;
      if (!ACCEPTED_TYPES.includes(file.type)) {
        onShowToast?.('Chỉ hỗ trợ ảnh định dạng PNG, JPEG hoặc WEBP.', 'error');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        onShowToast?.('Ảnh phải có dung lượng tối đa 8 MB.', 'error');
        return;
      }
      const nextBlob = URL.createObjectURL(file);
      setImageFile(file);
      setManagedPreviewUrl(nextBlob, true);
      setExtractedText('');
      setDetectedSubjectCode('');
      setKeywords([]);
      setActiveKeyword('');
      setScanWarning('');
      setCurrentScanId(null);
      setOcrDone(false);
      setMatchedResults(null);
      setRelatedDocuments([]);
      setIsReviewingHistory(false);
    },
    [onShowToast, setManagedPreviewUrl]
  );

  // Tải lịch sử khi mở modal
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const localItems = readHistory();

    getStudentOcrHistory()
      .then((savedScans) => {
        if (!active) return;
        const databaseItems = Array.isArray(savedScans)
          ? savedScans.map((scan) => ({
              id: `db-${scan.id || scan.scanId}`,
              scanId: scan.id || scan.scanId || null,
              source: 'db',
              title: scan.title || scan.fileName || 'Ảnh đề bài',
              imageUrl: scan.imageUrl || '',
              extractedText: scan.correctedText || scan.extractedText || '',
              detectedSubjectCode: scan.detectedSubjectCode || '',
              keywords: Array.isArray(scan.keywords) ? scan.keywords : [],
              matchedResults: Array.isArray(scan.matchedResults) ? scan.matchedResults : [],
              relatedDocuments: Array.isArray(scan.relatedDocuments) ? scan.relatedDocuments : [],
              isFavorite: Boolean(scan.isFavorite),
              createdAt: scan.createdAt || new Date().toISOString()
            }))
          : [];

        const seen = new Set();
        const combined = [...databaseItems, ...localItems]
          .filter((item) => {
            const key = item.scanId
              ? `scan-${item.scanId}`
              : `${item.title}|${(item.extractedText || '').slice(0, 80)}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .slice(0, HISTORY_LIMIT);

        setHistory(combined);
      })
      .catch(() => {
        if (active) setHistory(localItems);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  // Hỗ trợ đóng bằng Escape và dán ảnh trực tiếp bằng Ctrl+V
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isScanning) {
        onClose?.();
      }
    };
    const handlePaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            event.preventDefault();
            const named = new File(
              [pastedFile],
              `anh-dan-${Date.now()}.png`,
              { type: pastedFile.type || 'image/png' }
            );
            loadSelectedImage(named);
            onShowToast?.('Đã dán ảnh từ clipboard. Bấm "Quét ảnh" để nhận dạng.', 'info');
            return;
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [isOpen, isScanning, onClose, loadSelectedImage, onShowToast]);

  if (!isOpen) return null;

  const saveHistory = (entry) => {
    const newItem = {
      ...entry,
      id: entry.scanId ? `db-${entry.scanId}` : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: entry.createdAt || new Date().toISOString()
    };
    const nextLocal = [
      newItem,
      ...readHistory().filter((item) => (entry.scanId ? item.scanId !== entry.scanId : true))
    ].slice(0, HISTORY_LIMIT);
    writeLocalHistory(nextLocal);
    setHistory((prev) => [
      newItem,
      ...prev.filter((item) => item.id !== newItem.id)
    ].slice(0, HISTORY_LIMIT));
  };

  const resetSession = () => {
    setImageFile(null);
    setManagedPreviewUrl('', false);
    setExtractedText('');
    setDetectedSubjectCode('');
    setKeywords([]);
    setActiveKeyword('');
    setScanWarning('');
    setCurrentScanId(null);
    setOcrDone(false);
    setMatchedResults(null);
    setRelatedDocuments([]);
    setIsReviewingHistory(false);
  };

  const handleRunOcrSearch = async () => {
    if (!imageFile || isScanning) return;
    setIsScanning(true);
    setScanWarning('');
    setActiveKeyword('');
    try {
      const [uploadFile, thumbnail] = await Promise.all([
        prepareImageForUpload(imageFile),
        createThumbnailDataUrl(imageFile)
      ]);
      const res = await extractTextFromImage(uploadFile);
      const text = typeof res === 'string' ? res : (res.text || res.extractedText || '');
      const recognized = res.recognized !== false && Boolean(text.trim());
      const subjectCode = res.detectedSubjectCode || '';
      const kws = Array.isArray(res.keywords) ? res.keywords : [];
      const matches = Array.isArray(res.matchedResults) ? res.matchedResults : [];
      const docs = Array.isArray(res.relatedDocuments) ? res.relatedDocuments : [];
      const scanId = res.scanId || res.id || null;

      setCurrentScanId(scanId);
      setExtractedText(text);
      setDetectedSubjectCode(subjectCode);
      setKeywords(kws);
      setMatchedResults(matches);
      setRelatedDocuments(docs);
      setOcrDone(true);

      if (!recognized) {
        const msg =
          res.warning ||
          'Chưa nhận dạng được chữ rõ ràng từ ảnh. Bạn có thể nhập hoặc dán đề bài vào ô bên phải để tìm kiếm.';
        setScanWarning(msg);
        onShowToast?.(msg, 'warning');
      } else {
        saveHistory({
          scanId,
          source: scanId ? 'db' : 'local',
          title: res.title || imageFile.name,
          extractedText: text,
          detectedSubjectCode: subjectCode,
          keywords: kws,
          imageUrl: thumbnail,
          matchedResults: matches,
          relatedDocuments: docs,
          isFavorite: false,
          createdAt: res.createdAt
        });

        if (matches.length > 0) {
          onShowToast?.(
            subjectCode
              ? `Đã nhận diện môn #${subjectCode} và tìm thấy ${matches.length} bài viết tương đồng!`
              : `Đã trích xuất văn bản và tìm thấy ${matches.length} bài viết tương đồng!`,
            'success'
          );
        } else {
          onShowToast?.(
            subjectCode
              ? `Đã trích xuất văn bản từ ảnh đề bài (Môn #${subjectCode}).`
              : 'Đã trích xuất văn bản từ ảnh đề bài.',
            'success'
          );
        }
      }
    } catch (error) {
      onShowToast?.(error.message || 'Không thể nhận dạng ảnh.', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleReSearchWithEditedText = async () => {
    const query = extractedText.trim();
    if (!query) {
      onShowToast?.('Vui lòng nhập nội dung cần tìm kiếm.', 'error');
      return;
    }
    setIsScanning(true);
    setActiveKeyword('');
    setScanWarning('');
    try {
      const res = await searchSimilarQuestions(query, currentScanId);
      const matches = Array.isArray(res.matchedResults) ? res.matchedResults : [];
      const docs = Array.isArray(res.relatedDocuments) ? res.relatedDocuments : [];
      const subjectCode = res.detectedSubjectCode || '';
      const kws = Array.isArray(res.keywords) ? res.keywords : [];

      setDetectedSubjectCode(subjectCode);
      setKeywords(kws);
      setMatchedResults(matches);
      setRelatedDocuments(docs);
      setOcrDone(true);

      if (matches.length > 0) {
        onShowToast?.(`Tìm thấy ${matches.length} bài viết tương đồng trên diễn đàn!`, 'success');
      } else if (docs.length > 0) {
        onShowToast?.(`Tìm thấy ${docs.length} tài liệu học tập liên quan.`, 'info');
      } else {
        onShowToast?.('Chưa tìm thấy bài viết trùng khớp. Bạn có thể đăng câu hỏi mới ngay bên dưới.', 'info');
      }
    } catch (err) {
      onShowToast?.(err.message || 'Không thể tìm kiếm câu hỏi tương tự.', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSearchByKeyword = async (keyword) => {
    const cleanKeyword = (keyword || '').trim();
    if (!cleanKeyword) return;

    // Bấm lại vào từ khóa đang chọn -> quay lại tìm theo toàn bộ văn bản OCR
    if (activeKeyword && activeKeyword.toLowerCase() === cleanKeyword.toLowerCase()) {
      if (extractedText.trim()) {
        await handleReSearchWithEditedText();
      } else {
        setActiveKeyword('');
      }
      return;
    }

    setActiveKeyword(cleanKeyword);
    setIsScanning(true);
    try {
      const res = await searchSimilarQuestions(cleanKeyword);
      const matches = Array.isArray(res.matchedResults) ? res.matchedResults : [];
      const docs = Array.isArray(res.relatedDocuments) ? res.relatedDocuments : [];

      setMatchedResults(matches);
      setRelatedDocuments(docs);

      if (matches.length > 0) {
        onShowToast?.(`Tìm thấy ${matches.length} bài viết liên quan đến "${cleanKeyword}".`, 'success');
      } else {
        onShowToast?.(`Không có bài viết nào khớp từ khóa "${cleanKeyword}".`, 'info');
      }
    } catch (err) {
      onShowToast?.(err.message || 'Không thể tìm theo từ khóa.', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const reviewHistory = (item) => {
    setImageFile(null);
    setManagedPreviewUrl(item.imageUrl || '', false);
    setCurrentScanId(item.scanId || null);
    setExtractedText(item.extractedText || '');
    setDetectedSubjectCode(item.detectedSubjectCode || '');
    setKeywords(Array.isArray(item.keywords) ? item.keywords : []);
    setActiveKeyword('');
    setScanWarning('');
    setMatchedResults(Array.isArray(item.matchedResults) ? item.matchedResults : []);
    setRelatedDocuments(Array.isArray(item.relatedDocuments) ? item.relatedDocuments : []);
    setOcrDone(true);
    setIsReviewingHistory(true);
    setIsHistoryOpen(false);
  };

  const handleToggleFavorite = async (item) => {
    const nextFav = !item.isFavorite;
    setHistory((prev) =>
      prev.map((h) => (h.id === item.id ? { ...h, isFavorite: nextFav } : h))
    );
    const updatedLocal = readHistory().map((h) =>
      h.id === item.id ? { ...h, isFavorite: nextFav } : h
    );
    writeLocalHistory(updatedLocal);
    if (item.scanId) {
      await toggleFavoriteOcr(item.scanId).catch(() => {});
    }
  };

  const handleDeleteHistoryItem = async (item) => {
    setHistory((prev) => prev.filter((h) => h.id !== item.id));
    const updatedLocal = readHistory().filter(
      (h) => h.id !== item.id && (!item.scanId || h.scanId !== item.scanId)
    );
    writeLocalHistory(updatedLocal);
    if (item.scanId) {
      await deleteOcrScan(item.scanId).catch(() => {});
    }
    onShowToast?.('Đã xóa mục khỏi lịch sử OCR.', 'info');
  };

  const clearHistory = async () => {
    try {
      localStorage.removeItem(historyKey());
      setHistory([]);
      await clearAllOcrHistory().catch(() => {});
      onShowToast?.('Đã xóa toàn bộ lịch sử OCR.', 'success');
    } catch {
      onShowToast?.('Không thể xóa lịch sử OCR.', 'error');
    }
  };

  const openPost = (post) => {
    onClose();
    onOpenPostDetail?.(post);
  };

  const canScanNewImage = Boolean(imageFile) && !ocrDone;
  const canSearchText = Boolean(extractedText.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isScanning) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="OCR Snap to Find"
        className="bg-white rounded-[16px] shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col text-left"
      >
        <div className="px-5 py-3.5 bg-[#0F2942] text-white flex items-center justify-between border-b border-[#183a5c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-full bg-[#C8102E] flex items-center justify-center">
              <Camera size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 flex-wrap">
                <span>OCR Snap to Find: Tìm kiếm bằng ảnh đề bài</span>
                <span className="text-[10px] bg-[#C8102E] px-2 py-0.5 rounded font-semibold uppercase tracking-wide">
                  AI OCR
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                Tải ảnh, kéo thả hoặc dán (Ctrl+V) ảnh bài tập để trích xuất chữ và tìm lời giải tương tự.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isScanning}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-[8px] cursor-pointer disabled:opacity-50"
            aria-label="Đóng cửa sổ OCR"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <ClipboardPaste size={13} className="text-blue-600" />
              <span>Hỗ trợ kéo thả ảnh hoặc nhấn Ctrl+V để dán ảnh chụp màn hình</span>
            </span>
            <div className="flex items-center gap-2">
              {(previewUrl || extractedText || matchedResults) && (
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={resetSession}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#0F2942] cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw size={13} />
                  <span>Làm mới</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsHistoryOpen((open) => !open)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <History size={14} />
                <span>Lịch sử OCR</span>
                <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[11px] text-blue-700">
                  {history.length}
                </span>
              </button>
            </div>
          </div>

          {isHistoryOpen && (
            <section className="rounded-[12px] border border-slate-200 bg-slate-50 p-3" aria-label="Lịch sử OCR">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="text-xs sm:text-sm font-bold text-[#0F2942]">
                  Các lần OCR gần đây (Tối đa 10 lần)
                </h4>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Xóa tất cả</span>
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Chưa có lịch sử. Kết quả OCR sẽ được tự động lưu tại đây.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 rounded-[10px] border border-slate-200 bg-white p-2.5 hover:border-blue-200 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#0F2942]">
                          {item.title || 'Ảnh đã tải lên'}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 flex-wrap">
                          <Clock3 size={11} />
                          <span>
                            {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''}
                          </span>
                          {item.detectedSubjectCode && (
                            <span className="font-bold text-[#C8102E]">
                              #{item.detectedSubjectCode}
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-600">
                          {item.extractedText || 'Không có văn bản OCR'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(item)}
                          title={item.isFavorite ? 'Bỏ yêu thích' : 'Đánh dấu yêu thích'}
                          className={`p-1.5 rounded-[7px] border cursor-pointer transition-colors ${
                            item.isFavorite
                              ? 'bg-amber-50 border-amber-200 text-amber-500'
                              : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                          }`}
                        >
                          <Star size={13} className={item.isFavorite ? 'fill-amber-400' : ''} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistoryItem(item)}
                          title="Xóa bản ghi này"
                          className="p-1.5 rounded-[7px] border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 cursor-pointer transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewHistory(item)}
                          className="rounded-[7px] bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          Xem lại
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {isReviewingHistory && (
            <div className="rounded-[10px] bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-800 flex items-center justify-between gap-2">
              <span>Đang xem lại phiên OCR đã lưu. Bạn có thể sửa văn bản để tìm lại hoặc tải ảnh mới.</span>
              <button
                type="button"
                onClick={resetSession}
                className="text-xs font-bold text-blue-700 hover:underline shrink-0 cursor-pointer"
              >
                Quét ảnh mới
              </button>
            </div>
          )}

          {scanWarning && (
            <div className="rounded-[10px] bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-900 flex items-start gap-2">
              <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <span>{scanWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                const dropped = event.dataTransfer?.files?.[0];
                if (dropped) loadSelectedImage(dropped);
              }}
              className={`border rounded-[12px] p-3 flex flex-col justify-between transition-colors ${
                isDragging ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">Ảnh đề bài / bài tập:</span>
                  <span className="text-[10px] bg-slate-200/80 text-slate-700 font-semibold px-2 py-0.5 rounded">
                    PNG / JPG / WEBP · ≤ 8MB
                  </span>
                </div>
                <div
                  onClick={() => !isScanning && fileInputRef.current?.click()}
                  className="h-44 rounded-[10px] overflow-hidden border border-dashed border-slate-300 relative bg-white flex items-center justify-center cursor-pointer hover:border-blue-400 transition-colors"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={imageFile?.name || 'Ảnh đề bài'}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="p-4 text-center space-y-1.5">
                      <UploadCloud size={26} className="mx-auto text-blue-500" />
                      <p className="text-xs font-semibold text-slate-600">
                        Bấm để chọn ảnh, kéo thả hoặc Ctrl+V
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Ảnh rõ chữ sẽ giúp nhận dạng chính xác nhất
                      </p>
                    </div>
                  )}
                  {isScanning && (
                    <div className="absolute inset-0 bg-[#0F2942]/70 flex flex-col items-center justify-center text-white backdrop-blur-xs">
                      <RefreshCw size={22} className="animate-spin mb-1.5 text-blue-300" />
                      <span className="text-xs font-semibold">
                        Đang nhận dạng ký tự OCR &amp; tìm kiếm...
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  id="ocr-image-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) loadSelectedImage(file);
                  }}
                />
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-[8px] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  <UploadCloud size={15} />
                  <span>{previewUrl ? 'Đổi ảnh khác từ thiết bị' : 'Tải ảnh từ thiết bị'}</span>
                </button>
              </div>
            </div>

            <OcrTextEditor
              extractedText={extractedText}
              onExtractedTextChange={(nextText) => {
                setExtractedText(nextText);
                if (activeKeyword) setActiveKeyword('');
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {canScanNewImage && (
              <button
                type="button"
                disabled={isScanning}
                onClick={handleRunOcrSearch}
                className="w-full sm:w-auto px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs sm:text-[13px] rounded-[10px] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Search size={15} />
                <span>{isScanning ? 'Đang nhận dạng OCR...' : 'Quét ảnh và tìm câu hỏi tương tự'}</span>
              </button>
            )}

            {(ocrDone || (!imageFile && canSearchText)) && (
              <button
                type="button"
                disabled={isScanning || !canSearchText}
                onClick={handleReSearchWithEditedText}
                className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs sm:text-[13px] rounded-[10px] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Search size={15} />
                <span>
                  {isScanning
                    ? 'Đang tìm kiếm...'
                    : ocrDone
                      ? 'Tìm kiếm lại bằng văn bản đã sửa'
                      : 'Tìm kiếm theo nội dung đã nhập'}
                </span>
              </button>
            )}
          </div>

          <OcrMatchResults
            matchedResults={matchedResults}
            detectedSubjectCode={detectedSubjectCode}
            keywords={keywords}
            relatedDocuments={relatedDocuments}
            activeKeyword={activeKeyword}
            onSearchKeyword={handleSearchByKeyword}
            onResetKeywordFilter={handleReSearchWithEditedText}
            onOpenPost={openPost}
            onOpenPdfDocument={onOpenPdfDocument}
            onCreatePostFromOcr={() => {
              onClose();
              onCreatePostFromOcr?.({
                text: extractedText,
                subjectCode: detectedSubjectCode,
                keywords
              });
            }}
          />
        </div>
      </div>
    </div>
  );
}
