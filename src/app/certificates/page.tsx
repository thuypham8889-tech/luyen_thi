import { CertificateDirectory } from "@/components/CertificateDirectory";
import { EmptyState } from "@/components/EmptyState";
import { getActiveCertificates } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const certificates = await getActiveCertificates();
  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <p className="eyebrow">학습하기 · LUYỆN THI</p>
          <h1 className="page-title" style={{ fontSize: 32 }}>Chứng chỉ nghề</h1>
          <p>Chọn chứng chỉ để xem đề thi, chủ đề và tiến độ ôn tập.</p>
        </div>
      </div>
      {certificates.length ? (
        <CertificateDirectory certificates={certificates} />
      ) : (
        <EmptyState title="Chưa có chứng chỉ" description="Chứng chỉ đang hoạt động sẽ xuất hiện tại đây." />
      )}
    </>
  );
}
