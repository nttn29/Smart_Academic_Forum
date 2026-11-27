import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  GraduationCap,
  MessageCircle,
  PenLine,
  Upload
} from 'lucide-react';
import { apiFetch } from '../../services/apiFetch';
import { QuestionCard } from '../../components/GiangVien/Ui';
import { initialForName } from '../../components/common/initialForName';

const stats = [
  { label: 'Câu hỏi cần hỗ trợ', note: 'Theo môn phụ trách', icon: MessageCircle, color: 'blue', page: 'questions' },
  { label: 'Tài liệu trong kho', note: 'Tối đa 50 tài liệu gần nhất', icon: FileText, color: 'purple', page: 'documents' },
];

export default function Dashboard({
  onNavigate,
  onQuestion,
  onAction,
  onApprove,
  profile,
  questions: propQuestions
}) {
  const [documents, setDocuments] = useState([]);
  useEffect(() => {
    apiFetch('/api/v1/resources?size=50&lecturerOnly=true')
      .then((r) => (r.ok ? r.json() : []))
      .then((items) =>
        setDocuments(
          items.map((d) => {
            const ext = d.originalFileName?.split('.').pop()?.toUpperCase() || 'DOC';
            const color = ext === 'PDF' ? 'red' : ext.includes('PPT') ? 'purple' : ext.includes('XLS') ? 'green' : 'blue';
            return {
              ...d,
              name: d.title,
              type: ext,
              subject: d.subjectCode,
              size: d.fileSize,
              color
            };
          })
        )
      )
      .catch(() => {});
  }, []);

  const questionItems = propQuestions || [];

  const lecturerShortName = profile?.name?.trim()?.split(' ').at(-1) || 'giảng viên';

  return (
    <div className="page-content dashboard-page">
      <section className="gv-hero">
        <img
          className="gv-hero-photo"
          src="/dtu-building.png"
          alt="Khuôn viên Đại học Duy Tân"
        />
        <div className="gv-hero-copy">
          <span className="gv-hero-label">
            <GraduationCap size={14} />
            KHÔNG GIAN KẾT NỐI HỌC THUẬT
          </span>
          <h1>
            Chia sẻ tri thức.
            <br />
            <span>Đồng hành cùng sinh viên.</span>
          </h1>
          <p>
            Mỗi câu trả lời của thầy mở ra một góc nhìn mới. Cùng xây dựng cộng đồng
            học thuật đáng tin cậy tại Đại học Duy Tân.
          </p>
          <div className="gv-hero-actions">
            <button
              type="button"
              className="button-hero-primary"
              onClick={() => onNavigate('questions')}
            >
              Hỗ trợ sinh viên <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="button-hero-secondary"
              onClick={() => onAction('guide')}
            >
              <PenLine size={16} />
              Viết bài hướng dẫn
            </button>
          </div>
        </div>
        <div className="gv-hero-caption">
          <span>
            <i />
            CỘNG ĐỒNG DTU
          </span>
          <b>Học hỏi cùng nhau, tiến xa cùng nhau.</b>
          <small>Smart Academic Forum · Đại học Duy Tân</small>
        </div>
      </section>

      <div className="stats-grid gv-stats">
        {stats.map(({ label, note, icon: Icon, color, page }) => (
          <button
            type="button"
            className="stat-card"
            key={label}
            onClick={() => onNavigate(page)}
          >
            <span className={`stat-icon ${color}`}>
              <Icon size={19} />
            </span>
            <span className="gv-stat-copy">
              <small>{label}</small>
              <strong>
                {page === 'documents'
                  ? String(documents.length).padStart(2, '0')
                  : page === 'questions'
                    ? String(questionItems.length).padStart(2, '0')
                    : '00'}
              </strong>
              <em>{note}</em>
            </span>
            <ArrowUpRight className="gv-stat-arrow" size={16} />
          </button>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="gv-feed-column">
          <section className="surface gv-composer" aria-label="Chia sẻ học thuật">
            <div>
              <span className="gv-avatar">
                {profile?.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={`Ảnh đại diện ${profile.name || 'Giảng viên'}`}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  initialForName(profile.name)
                )}
              </span>
              <button type="button" onClick={() => onAction('guide')}>
                Thầy {lecturerShortName} muốn chia sẻ kiến thức gì hôm nay?
              </button>
            </div>
            <div className="gv-composer-actions">
              <button type="button" onClick={() => onAction('guide')}>
                <PenLine size={16} />
                Bài hướng dẫn
              </button>
              <button type="button" onClick={() => onAction('upload')}>
                <Upload size={16} />
                Chia sẻ tài liệu
              </button>
            </div>
          </section>

          <section className="surface gv-feed" aria-label="Danh sách câu hỏi">
            {questionItems.length > 0 ? (
              <div className="gv-feed-list">
                {questionItems.map((question, idx) => (
                  <QuestionCard
                    key={question.id || question.title || idx}
                    question={question}
                    compact
                    onOpen={() => onQuestion(question)}
                    onApprove={onApprove}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <MessageCircle size={22} />
                </div>
                <strong>Chưa có câu hỏi nào</strong>
                <p>
                  Hiện chưa có thảo luận nào trên diễn đàn. Thầy có thể xem toàn bộ câu hỏi trong mục Câu hỏi.
                </p>
              </div>
            )}

            <div className="surface-bottom">
              <button
                type="button"
                className="link-button"
                onClick={() => onNavigate('questions')}
              >
                Khám phá tất cả câu hỏi <ArrowRight size={15} />
              </button>
            </div>
          </section>
        </div>

        <aside className="right-rail gv-dashboard-rail">
          <section className="surface gv-resource-widget">
            <div className="gv-widget-heading">
              <h2>
                <BookOpen size={17} />
                Tài liệu nổi bật
              </h2>
              <button
                type="button"
                aria-label="Xem kho tài liệu"
                onClick={() => onNavigate('documents')}
              >
                <ArrowUpRight size={16} />
              </button>
            </div>

            {documents.length > 0 ? (
              documents.slice(0, 3).map((document) => (
                <button
                  type="button"
                  className="gv-resource-row"
                  key={document.id || document.name}
                  onClick={() => onNavigate('documents')}
                >
                  <span className={`gv-file-badge ${document.color}`}>
                    {document.type}
                  </span>
                  <span>
                    <b>{document.name}</b>
                    <small>{document.subject}</small>
                    <em>
                      {document.downloads} lượt tải · {document.size}
                    </em>
                  </span>
                </button>
              ))
            ) : (
              <p className="gv-resource-empty">Chưa có tài liệu nào được đăng tải.</p>
            )}

            <button
              type="button"
              className="gv-widget-link"
              onClick={() => onAction('upload')}
            >
              <Upload size={14} />
              Chia sẻ tài liệu mới
            </button>
          </section>

          <section className="gv-academic-note">
            <GraduationCap size={24} />
            <div>
              <h3>Cùng giữ gìn liêm chính học thuật</h3>
              <p>
                Gợi mở cách tư duy, trích dẫn nguồn và khuyến khích sinh viên tự tìm
                lời giải.
              </p>
              <button type="button" onClick={() => onAction('criteria')}>
                Xem tiêu chí xác minh <ArrowRight size={13} />
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
