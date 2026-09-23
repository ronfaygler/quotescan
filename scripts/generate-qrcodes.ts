import { mkdir } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { getBusinessName } from "../lib/businesses";
import { buildSurveyUrl } from "../lib/survey-url";

const OUTPUT_DIR = path.resolve(process.cwd(), "out/qrcodes");

async function generateForSlug(slug: string): Promise<void> {
  const businessName = getBusinessName(slug);
  if (!businessName) {
    throw new Error(`Unknown business slug: ${slug}`);
  }

  const url = buildSurveyUrl(slug);
  const outputPath = path.join(OUTPUT_DIR, `${slug}.png`);

  await QRCode.toFile(outputPath, url, {
    errorCorrectionLevel: "H",
    width: 600,
    margin: 2,
  });

  console.log(`Generated ${outputPath} -> ${url} (${businessName})`);
}

async function main(): Promise<void> {
  const slugs = process.argv.slice(2);
  if (slugs.length === 0) {
    throw new Error("Usage: tsx scripts/generate-qrcodes.ts <slug> [slug...]");
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const slug of slugs) {
    await generateForSlug(slug);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
