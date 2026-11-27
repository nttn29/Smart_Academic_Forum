import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  MessageSquarePlus,
  Search,
  Sparkles,
  X
} from 'lucide-react';

export default function OcrMatchResults({
  matchedResults,
  detectedSubjectCode,
  keywords = [],
  relatedDocuments = [],
  activeKeyword = '',
  onSearchKeyword,
  onResetKeywordFilter,
  onOpenPost,
  onOpenPdfDocument,
  onCreatePostFromOcr
}) {
  if (!matchedResults && (!relatedDocuments || relatedDocuments.length === 0) && !detectedSubjectCode) {
    return null;
  }

  const posts = Array.isArray(matchedResults) ? matchedResults : [];
  const docs = Array.isArray(relatedDocuments) ? relatedDocuments : [];
  const tagsList = Array.isArray(keywords)
    ? keywords
    : typeof keywords === 'string' && keywords.trim()
      ? keywords.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

  return (
    <div className="mt-4 pt-4 border-t border-slate-200 space-y-4 text-left">
      {(detectedSubjectCode || tagsList.length > 0) && (
        <section className="bg-gradient-to-r from-blue-50/90 via-sky-50/50 to-white border border-blue-200 rounded-[12px] p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <span className="text-xs font-bold text-[#0F2942] flex items-center gap-1.5">
              <Sparkles size={14} className="text-blue-600" />
              <span>Phân tích nội dung &amp; từ khóa chính</span>
            </span>
            {activeKeyword ? (
              <button
                type="button"
                onClick={() => onResetKeywordFilter?.()}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-100 hover:bg-blue-200 px-2 py-0.5 rounded-full cursor-pointer"
              >
                <span>Đang lọc: {activeKeyword}</span>
                <X size={11} />
              </button>
            ) : (
              <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full">
                Tự động trích xuất
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {detectedSubjectCode && (
              <button
                type="button"
                onClick={() => onSearchKeyword?.(detectedSubjectCode)}
                title={`Bấm để tìm kiếm các bài viết môn #${detectedSubjectCode}`}
                className="inline-flex items-center gap-1.5 bg-[#0F2942] hover:bg-blue-900 text-white px-2.5 py-1 rounded-[7px] text-xs font-bold transition-all cursor-pointer"
              >
                <BookOpen size={12} className="text-amber-300" />
                <span>Môn học: #{detectedSubjectCode}</span>
                <Search size={11} className="text-slate-300" />
              </button>
            )}

            {tagsList.map((tag, idx) => {
              const isActive = activeKeyword && activeKeyword.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  type="button"
                  key={`${tag}-${idx}`}
                  onClick={() => onSearchKeyword?.(tag)}
                  title={`Bấm để lọc câu hỏi & tài liệu theo từ khóa "${tag}"`}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-xs font-semibold transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-white hover:bg-blue-600 hover:text-white border-blue-200 hover:border-blue-600 text-blue-800'
                  }`}
                >
                  <Search size={11} />
                  <span>{tag}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Bấm vào mã môn hoặc từ khóa để lọc nhanh câu hỏi &amp; tài liệu liên quan (không làm mất văn bản đã quét).
          </p>
        </section>
      )}

      <section className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-xs font-bold text-[#0F2942] uppercase tracking-wider flex items-center gap-1.5">
            <span>Câu hỏi tương đồng trên SAF</span>
            <span className="text-[11px] font-semibold text-slate-500 normal-case">
              ({posts.length} kết quả)
            </span>
          </h4>
          {posts.length > 0 && posts[0]?.similarity && (
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              Độ khớp cao nhất: {posts[0].similarity}
            </span>
          )}
        </div>

        {posts.length === 0 ? (
          <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-[12px] text-center text-xs text-slate-500">
            Chưa có bài viết trùng khớp trên diễn đàn. Bạn có thể chỉnh sửa từ khóa hoặc đăng câu hỏi mới ngay bên dưới.
          </div>
        ) : (
          <div className="space-y-2.5">
            {posts.map((item, index) => {
              const post = item.post || item;
              const similarity = item.similarity || '';
              const hasVerified = Boolean(post.hasVerifiedAnswer || post.verifiedAnswer);

              return (
                <div
                  key={post.id || index}
                  className={`border rounded-[12px] p-3.5 text-left transition-all ${
                    hasVerified
                      ? 'bg-emerald-50/70 border-emerald-300 hover:border-emerald-400'
                      : 'bg-white border-slate-200 hover:border-blue-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(post.subjectCode || detectedSubjectCode) && (
                        <span className="text-[10px] bg-[#C8102E] text-white font-bold px-2 py-0.5 rounded">
                          #{post.subjectCode || detectedSubjectCode}
                        </span>
                      )}
                      {hasVerified && (
                        <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1 bg-emerald-100 px-2 py-0.5 rounded-full">
                          <CheckCircle2 size={12} className="text-emerald-600" />
                          <span>{post.verifiedAnswer?.badgeText || 'Đã có đáp án xác thực của Giảng viên'}</span>
                        </span>
                      )}
                    </div>
                    {similarity && (
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        Độ tương đồng: {similarity}
                      </span>
                    )}
                  </div>

                  <h5
                    onClick={() => onOpenPost?.(post)}
                    className="font-extrabold text-sm text-[#0F2942] hover:text-blue-600 cursor-pointer"
                  >
                    {post.title}
                  </h5>

                  {post.verifiedAnswer && (
                    <div className="mt-2 p-2.5 bg-white rounded-[8px] border border-emerald-200 text-xs text-slate-700">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-900 mb-0.5">
                        <Award size={13} className="text-emerald-600" />
                        <span>Lời giải bảo chứng:</span>
                        {post.verifiedAnswer.verifiedBy && (
                          <span className="text-emerald-700">{post.verifiedAnswer.verifiedBy}</span>
                        )}
                      </div>
                      <p className="line-clamp-2 text-slate-700">{post.verifiedAnswer.summary}</p>
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-200/80 flex-wrap gap-2">
                    <span className="text-[11px] text-slate-500">
                      Đăng bởi: {post.author?.name || 'Sinh viên'}
                      {post.author?.cohort ? ` • ${post.author.cohort}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenPost?.(post)}
                      className={`px-3 py-1 text-xs font-bold rounded-[7px] transition-colors flex items-center gap-1 cursor-pointer ${
                        hasVerified
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      <span>Xem lời giải chi tiết</span>
                      <ExternalLink size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {docs.length > 0 && (
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#0F2942] uppercase tracking-wider flex items-center gap-1.5">
              <FileText size={14} className="text-blue-600" />
              <span>Tài liệu học tập liên quan (Resource Hub)</span>
            </h4>
            <span className="text-[11px] font-semibold text-slate-500">Giáo trình &amp; Slide</span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {docs.map((doc, idx) => (
              <div
                key={doc.id || idx}
                className="flex items-center justify-between gap-3 p-3 bg-slate-50 hover:bg-blue-50/40 border border-slate-200 hover:border-blue-200 rounded-[10px] transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-[8px] bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={15} />
                  </div>
                  <div className="min-w-0">
                    <h6 className="text-xs font-bold text-[#0F2942] truncate" title={doc.title}>
                      {doc.title}
                    </h6>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {doc.subjectCode && <span>Môn: #{doc.subjectCode}</span>}
                      {doc.teacher && <span>• GV: {doc.teacher}</span>}
                      {(doc.size || doc.sizeMb) && <span>• {doc.size || doc.sizeMb}</span>}
                    </p>
                    {doc.description && (
                      <p className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">
                        {doc.description}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={doc.available === false}
                  onClick={() => onOpenPdfDocument?.(doc)}
                  className="shrink-0 px-2.5 py-1.5 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 text-slate-700 rounded-[7px] text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Eye size={12} />
                  <span>Xem</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-gradient-to-r from-[#0F2942] to-[#183a5c] text-white rounded-[12px] p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
        <div className="min-w-0 text-left">
          <h4 className="font-bold text-xs sm:text-sm flex items-center gap-2">
            <MessageSquarePlus size={16} className="text-amber-300" />
            <span>Chưa tìm thấy lời giải phù hợp?</span>
          </h4>
          <p className="text-xs text-slate-300 mt-0.5">
            Đăng ngay nội dung bài tập này lên Diễn đàn để nhận đáp án từ Giảng viên và cộng đồng DTU.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCreatePostFromOcr?.()}
          className="shrink-0 w-full sm:w-auto px-3.5 py-2 bg-[#C8102E] hover:bg-[#a50d26] text-white rounded-[8px] text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>Đăng câu hỏi lên diễn đàn</span>
          <ArrowRight size={13} />
        </button>
      </section>
    </div>
  );
}
