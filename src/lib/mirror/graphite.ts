export type StepId =
  | "sniff"
  | "txt"
  | "rtf"
  | "docx"
  | "fb2"
  | "epub"
  | "pdf-text"
  | "pdf-ocr"
  | "image-ocr"
  | "count"
  | "open-preview"
  | "owner";

export type PathPlan = {
  steps: StepId[];
  score: number;
  note: string;
};

const COST: Record<StepId, number> = {
  sniff: 0,
  txt: 1,
  rtf: 2,
  docx: 3,
  fb2: 3,
  epub: 4,
  "pdf-text": 3,
  "pdf-ocr": 8,
  "image-ocr": 7,
  count: 1,
  "open-preview": 2,
  owner: 1,
};

function extension(name: string) {
  return name.split(".").pop()?.toLowerCase() || "";
}

function scoreOf(steps: StepId[]) {
  return steps.reduce((sum, step) => sum + COST[step], 0);
}

export function planPath(file: { name: string; type: string }): PathPlan {
  const ext = extension(file.name);
  const steps: StepId[] = ["sniff"];
  if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff"].includes(ext)) {
    steps.push("image-ocr");
  } else if (ext === "pdf" || file.type === "application/pdf") steps.push("pdf-text");
  else if (ext === "docx") steps.push("docx");
  else if (ext === "epub") steps.push("epub");
  else if (ext === "fb2") steps.push("fb2");
  else if (ext === "rtf") steps.push("rtf");
  else steps.push("txt");
  steps.push("count", "open-preview", "owner");
  return { steps, score: scoreOf(steps), note: "короткий путь по типу файла" };
}

export function improvePath(plan: PathPlan, failed: StepId): PathPlan | null {
  if (failed === "pdf-text" && plan.steps.includes("pdf-text")) {
    const steps = plan.steps.map((step) => (step === "pdf-text" ? "pdf-ocr" : step)) as StepId[];
    return { steps, score: scoreOf(steps), note: "текстовый слой пуст, путь переложен на распознавание" };
  }
  if ((failed === "txt" || failed === "docx") && !plan.steps.includes("image-ocr")) {
    const steps = plan.steps.map((step) => (step === failed ? "image-ocr" : step)) as StepId[];
    return { steps, score: scoreOf(steps), note: "чтение не удалось, путь переложен на распознавание страницы" };
  }
  return null;
}

export function pathLabel(plan: PathPlan) {
  return `${plan.steps.join(" → ")} · вес ${plan.score}`;
}
