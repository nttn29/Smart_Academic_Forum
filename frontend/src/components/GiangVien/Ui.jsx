import { useEffect, useId, useRef } from 'react';
import { Clock3, MessageCircle, X } from 'lucide-react';
import { initialForName } from '../common/initialForName';

export function SectionTitle({ eyebrow, title, description, action }) {
  const hasHeading = Boolean(eyebrow || title || description);
  return (
    <div className={`section-title${!hasHeading ? ' section-title--actions-only' : ''}`}>
      {hasHeading && (
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          {title && <h1>{title}</h1>}
          {description && <p className="section-description">{description}</p>}
        </div>
      )}
      {action}
    </div>
  );
}

export function SubjectTag({ color, children }) {
  return <span className={`subject-tag ${color || 'blue'}`}>{children}</span>;
}

export function QuestionCard({ question = {}, onOpen, compact = false }) {
  const student = question.student || 'Sinh viên';
  const color = question.color || 'blue';
  const subject = question.subject || 'Cấu trúc dữ liệu';
  const time = question.time || 'Vừa xong';
  const replies = Number(question.replies) || 0;
  const title = question.title || 'Câu hỏi học thuật';
  const excerpt = question.excerpt || question.content || '';

  return (
    <article
      className={`question-card ${compact ? 'compact' : ''}`}
      onClick={onOpen}
    >
      <div className="question-card-top">
        <div className="avatar student-avatar">{initialForName(student)}</div>
        <div className="question-body">
          <div className="gv-question-author">
            <b>{student}</b>
            <span>Sinh viên</span>
            <small>
              <Clock3 size={12} />
              {time}
            </small>
          </div>
          <div className="tag-row">
            <SubjectTag color={color}>{subject}</SubjectTag>
            {question.priority && <span className="priority-tag">Cần ưu tiên</span>}
          </div>
          <h3>{title}</h3>
          {excerpt && <p className="question-excerpt">{excerpt}</p>}
        </div>
      </div>

      <div className="question-card-footer">
        <div className="question-meta">
          <span>
            <MessageCircle size={14} className="text-blue-600" />
            {replies} câu trả lời
          </span>
          {replies === 0 && (
            <span className="gv-no-answer">Hãy là người đầu tiên hỗ trợ</span>
          )}
        </div>
        <button
          type="button"
          className="button detail-button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen?.();
          }}
          aria-label={`Trả lời câu hỏi: ${title}`}
        >
          <MessageCircle size={14} />
          Trả lời &amp; thảo luận
        </button>
      </div>
    </article>
  );
}

export function Modal({ title, description, onClose, children, footer, maxWidth }) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.focus();
    const onKeyDown = (event) => {
      if (!dialog.contains(document.activeElement)) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const focusable = [
        ...dialog.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
        ),
      ].filter((element) => element.getClientRects().length);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === dialog)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      dialog.removeEventListener('keydown', onKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, []);
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="surface modal-card"
        style={maxWidth ? { maxWidth, width: '100%' } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-header-titles">
            <h2 id={titleId}>{title}</h2>
            {description && <p id={descriptionId}>{description}</p>}
          </div>
          <button
            type="button"
            className="icon-button close-button"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
