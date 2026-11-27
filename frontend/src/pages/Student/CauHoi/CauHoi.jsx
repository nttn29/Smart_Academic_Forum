import React, { useState, useMemo } from 'react';
import { HelpCircle, PlusCircle } from 'lucide-react';

import CauHoiCard from './CauHoiCard';
import CauHoiFilterBar from './CauHoiFilterBar';

export default function MyQuestionsView({ posts = [], onOpenCreatePost, onOpenPostDetail }) {
  const [statusFilter, setStatusFilter] = useState('all');

  // Chuyển đổi các bài đăng câu hỏi thực tế của sinh viên thành danh sách câu hỏi
  const questionsFromPosts = useMemo(() => {
    return (posts || [])
      .filter((p) => !p.type || p.type === 'question')
      .map((p) => {
        const hasVerified = Boolean(p.verifiedAnswer);
        const commentsCount = p.stats?.comments || (Array.isArray(p.comments) ? p.comments.length : 0);
        return {
          id: p.id,
          title: p.title,
          subject: p.subjectCode ? (p.subjectCode.startsWith('#') ? p.subjectCode : '#' + p.subjectCode) : '#Chung',
          time: p.createdAt || 'Vừa xong',
          upvotes: p.stats?.upvotes || 0,
          answers: commentsCount,
          hasVerified,
          status: hasVerified ? 'verified' : (p.status || 'pending'),
          verifiedBy: p.verifiedAnswer?.verifiedBy || null,
          rawPost: p
        };
      });
  }, [posts]);

  // Danh sách câu hỏi thực tế từ database
  const allMyQuestions = questionsFromPosts;

  const filteredQuestions = allMyQuestions.filter((question) => {
    if (statusFilter === 'verified' && !question.hasVerified) return false;
    if (statusFilter === 'pending' && question.status !== 'pending') return false;
    if (statusFilter === 'closed' && question.status !== 'closed') return false;
    return true;
  });

  const totalQuestions = allMyQuestions.length;
  const verifiedCount = allMyQuestions.filter((q) => q.hasVerified).length;
  const totalUpvotes = allMyQuestions.reduce((acc, q) => acc + (q.upvotes || 0), 0);
  const resolutionRate = totalQuestions > 0 ? `${Math.round((verifiedCount / totalQuestions) * 100)}%` : '0%';

  return (
    <div className="space-y-5 text-left">
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200/80 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#0F2942] flex items-center gap-2">
              <HelpCircle size={20} className="text-[#C8102E]" />
              <span>Câu hỏi của tôi & Thống kê học thuật</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenCreatePost('question')}
            className="px-3.5 py-2 bg-[#C8102E] hover:bg-[#a50d26] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
          >
            <PlusCircle size={16} />
            <span>Đặt câu hỏi mới</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-xl font-black text-[#0F2942]">{totalQuestions}</p>
            <p className="text-xs text-slate-500 font-medium">Tổng câu hỏi đã gửi</p>
          </div>
          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
            <p className="text-xl font-black text-emerald-700">{verifiedCount}</p>
            <p className="text-xs text-emerald-600 font-medium">Đã có Verified Answer</p>
          </div>
          <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
            <p className="text-xl font-black text-blue-700">{totalUpvotes}</p>
            <p className="text-xs text-blue-600 font-medium">Lượt hữu ích (Upvotes)</p>
          </div>
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
            <p className="text-xl font-black text-amber-700">{resolutionRate}</p>
            <p className="text-xs text-amber-600 font-medium">Tỷ lệ giải quyết</p>
          </div>
        </div>
      </div>

      <CauHoiFilterBar
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        totalQuestions={totalQuestions}
      />

      <div className="space-y-4">
        {filteredQuestions.map((question) => (
          <CauHoiCard
            key={question.id}
            question={question}
            onOpenDetails={() => {
              if (onOpenPostDetail) {
                onOpenPostDetail(
                  question.rawPost || {
                    id: question.id,
                    title: question.title,
                    content: question.title,
                    subjectCode: (question.subject || '').replace('#', ''),
                    author: {
                      name: 'Sinh viên',
                      avatar: '',
                      role: 'Sinh viên',
                      cohort: ''
                    },
                    createdAt: question.time,
                    stats: { upvotes: question.upvotes, comments: question.answers, shares: 0, isUpvoted: false },
                    tags: [question.subject],
                    comments: []
                  }
                );
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}
