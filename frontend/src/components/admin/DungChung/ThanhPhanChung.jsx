import { BellOff, CircleCheck, Clock3, Search, XCircle } from 'lucide-react';
export function Card({ title, chip, children, className = '' }) {
  return (
    <section className={`sa-card ${className}`}>
      <div className="card-heading">
        <h2>{title}</h2>
        {chip && <span className="chip">{chip}</span>}
      </div>
      {children}
    </section>
  );
}
export function Badge({ status }) {
  const [label, Icon] = {
    pending: ['Chờ duyệt', Clock3],
    approved: ['Đã duyệt', CircleCheck],
    rejected: ['Từ chối', XCircle],
  }[status];
  return (
    <span className={`badge ${status}`}>
      <Icon size={13} />
      {label}
    </span>
  );
}
export function Toggle({ value, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={value}
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={`toggle ${value ? 'on' : ''}`}
    >
      <span />
    </button>
  );
}
export function Empty({ text = 'Chưa có nội dung nào ở đây.' }) {
  return (
    <div className="empty">
      <BellOff size={34} />
      <p>{text}</p>
    </div>
  );
}
export function SearchBox({ value, onChange, placeholder = 'Tìm kiếm...' }) {
  return (
    <div className="search">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
