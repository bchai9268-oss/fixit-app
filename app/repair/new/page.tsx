import RepairWizard from "./RepairWizard";

export default async function NewRepairPage({ searchParams }: { searchParams: Promise<{ device?: string; symptom?: string }> }) {
  const { device = "phone", symptom } = await searchParams;
  return <RepairWizard initialDevice={device} initialSymptom={symptom} />;
}
