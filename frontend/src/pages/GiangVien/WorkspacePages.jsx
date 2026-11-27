import DocumentsView from '../Student/TaiLieu/TaiLieu';
import AiSummaryModal from '../Student/Modals/AiSummaryModal';
import { resourceFile, apiFetch } from '../../services/apiFetch';
import { useEffect, useMemo, useState } from 'react';
import {
  Filter,
  MessageCircle,
  Plus,
  Search
} from 'lucide-react';
import { QuestionCard, SectionTitle } from '../../components/GiangVien/Ui';
import CustomSelect from '../../components/common/CustomSelect';

export function QuestionsPage({
  onQuestion,
  onAction,
  subject,
  onSubjectChange,
  questions: propQuestions
}) {
  const [availableSubjects, setAvailableSubjects] = useState([]);
  useEffect(() => {
    apiFetch('/api/subjects')
      .then((r) => (r.ok ? r.json() : []))
      .then(setAvailableSubjects)
      .catch(() => {});
  }, []);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Mới nhất');
  const questionItems = propQuestions || [];

  const rows = useMemo(() => {
    const list = questionItems;
    const filtered = list.filter(
      (q) =>
        (subject === 'Tất cả môn học' ||
          q.subject === subject ||
          q.raw?.subjectCode === subject) &&
        `${q.title || ''} ${q.excerpt || ''} ${q.student || ''}`
          .toLowerCase()
          .includes(query.toLowerCase())
    );
    if (sort === 'Chưa trả lời')
      return [...filtered].sort((a, b) => (Number(a.replies) || 0) - (Number(b.replies) || 0));
    if (sort === 'Nhiều tương tác')
      return [...filtered].sort((a, b) => (Number(b.replies) || 0) - (Number(a.replies) || 0));
    return filtered;
  }, [questionItems, query, subject, sort]);

  return (
    <div className="page-content">
      <SectionTitle
        action={
          <button
            type="button"
            className="button button-primary"
            onClick={() => onAction('guide')}
          >
            <Plus size={16} />
            Tạo bài hướng dẫn
          </button>
        }
      />

      <div className="filter-bar">
        <label className="filter-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tiêu đề, nội dung hoặc tên sinh viên..."
          />
        </label>
        <CustomSelect
          ariaLabel="Lọc theo môn học"
          value={subject}
          onChange={(nextValue) => onSubjectChange(nextValue)}
          icon={<Filter size={15} />}
          variant="white"
          menuMinWidth={230}
          className="gv-filter-select"
          options={[
            { value: 'Tất cả môn học', label: 'Tất cả môn học' },
            ...availableSubjects.map((c) => ({ value: c.code, label: c.title }))
          ]}
        />
        <CustomSelect
          ariaLabel="Sắp xếp câu hỏi"
          value={sort}
          onChange={setSort}
          variant="white"
          menuMinWidth={170}
          className="gv-sort-select"
          options={[
            { value: 'Mới nhất', label: 'Mới nhất' },
            { value: 'Chưa trả lời', label: 'Chưa trả lời' },
            { value: 'Nhiều tương tác', label: 'Nhiều tương tác' }
          ]}
        />
      </div>

      <div className="question-list full-question-list">
        {rows.length ? (
          rows.map((q, idx) => (
            <QuestionCard
              key={q.id || q.title || idx}
              question={q}
              onOpen={() => onQuestion(q)}
            />
          ))
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <MessageCircle size={22} />
            </div>
            <strong>Không tìm thấy câu hỏi phù hợp</strong>
            <p>Thử thay đổi từ khóa tìm kiếm hoặc chọn lại bộ lọc môn học khác.</p>
            {(query || subject !== 'Tất cả môn học') && (
              <button
                type="button"
                className="button button-soft"
                onClick={() => {
                  setQuery('');
                  onSubjectChange('Tất cả môn học');
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function DocumentsPage() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [summaryDocument, setSummaryDocument] = useState(null);
  return (
    <div className="page-content lecturer-documents">
      {message && (
        <p role="status" className="gv-doc-status">
          {message}
        </p>
      )}
      <DocumentsView
        documents={items}
        setDocuments={setItems}
        onRequireLogin={() => true}
        onShowToast={setMessage}
        lecturerOnly
        canUpload
        onOpenPdfModal={resourceFile}
        onOpenSummaryModal={setSummaryDocument}
      />
      <AiSummaryModal
        isOpen={Boolean(summaryDocument)}
        onClose={() => setSummaryDocument(null)}
        documentData={summaryDocument}
        onShowToast={setMessage}
      />
    </div>
  );
}
