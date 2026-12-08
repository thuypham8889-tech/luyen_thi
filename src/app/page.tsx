import { CertificateDirectory } from "@/components/CertificateDirectory";
import { EmptyState } from "@/components/EmptyState";
import { getActiveCertificates } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const certificates = await getActiveCertificates();

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">화이팅 · BẠN LÀM ĐƯỢC</p>
          <h1>Học vững hôm nay.<br /><span>Thi đỗ ngày mai.</span></h1>
          <p className="hero-text">Ôn thi chứng chỉ nghề tại Hàn Quốc theo nhịp độ của bạn. Mỗi ngày một chút, tự tin hơn từng ngày.</p>
        </div>
        <div className="hero-seal" aria-hidden="true"><b>오늘</b><small>STUDY · GROW</small></div>
      </section>
      {certificates.length > 0 ? (
        <CertificateDirectory certificates={certificates} />
      ) : (
        <section className="section-head" style={{ display: "block" }}>
          <p className="eyebrow">BẮT ĐẦU HỌC</p>
          <EmptyState
            title="Chưa có chứng chỉ đang mở"
            description="Các chứng chỉ được kích hoạt trong Supabase sẽ xuất hiện ở đây."
          />
        </section>
      )}
      <footer className="page-footer"><span>HỌC NGHỀ · 학습 공간</span><span>Dữ liệu đồng bộ từ Supabase</span></footer>
    </>
  );
}
