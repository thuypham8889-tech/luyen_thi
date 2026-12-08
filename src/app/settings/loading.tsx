export default function SettingsLoading() {
  return (
    <div aria-label="Đang tải cài đặt" aria-live="polite">
      <div className="skeleton skeleton-line" style={{ width: 190, height: 22, marginBottom: 22 }} />
      <div className="settings-grid">
        <div className="skeleton-card" style={{ minHeight: 230 }} />
        <div className="skeleton-card" style={{ minHeight: 180 }} />
      </div>
    </div>
  );
}
