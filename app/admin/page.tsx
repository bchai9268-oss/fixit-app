import AdminDashboard from "./AdminDashboard";
import AdminLogin from "./AdminLogin";
import { getAdminSession, hasAdminAccount } from "../admin-auth";
import { listRepairs, listReviews, type RepairJob, type RepairReview } from "../repairs";
import { getLineConnection } from "../line";
import { listPayments, type PaymentRecord } from "../payments";
import { listNews, type NewsPost } from "../news";
import { cloudinaryConfigured } from "../cloudinary";

export const dynamic = "force-dynamic";

type AdminPageProps = { searchParams: Promise<{ error?: string; setup?: string }> };

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await getAdminSession();
  if (session) {
    let jobs: RepairJob[] = [];
    let payments: PaymentRecord[] = [];
    let reviews: Array<RepairReview & { repairId: string; customerName: string; deviceModel: string }> = [];
    let news: NewsPost[] = [];
    try { [jobs, payments, reviews, news] = await Promise.all([listRepairs(), listPayments(), listReviews(), listNews()]); } catch (error) { console.error("Unable to load admin data", error); }
    const lineConnection = await getLineConnection();
    return <AdminDashboard admin={session} initialJobs={jobs} initialPayments={payments} initialReviews={reviews} initialNews={news} lineConnection={lineConnection} storageConfigured={cloudinaryConfigured()} />;
  }

  const params = await searchParams;
  const configured = await hasAdminAccount();
  return <AdminLogin error={params.error} setupComplete={params.setup === "complete"} configured={configured} />;
}
