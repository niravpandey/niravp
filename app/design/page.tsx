import type { Metadata } from "next";
import katex from "katex";
import Footer from "@/components/layout/Footer";
import ColorStrip, { type Swatch } from "./ColorStrip";

export const metadata: Metadata = {
  title: "Design · Nirav Pandey",
  description: "The fonts, colors, design choices and styling tools this site uses.",
};

// The type specimen: one line per font, all at the same size.
const KATEX = (tex: string) => katex.renderToString(tex, { throwOnError: false });

// One contiguous strip, darks first, then the pale tones. Names sit in white on each swatch (dark on the pale ones).
const COLORS: Swatch[] = [
  { name: "Navbar", token: "--grad-to", hex: "#3f494e" },
  { name: "Titles", token: "--heading", hex: "#373f44" },
  { name: "Links", token: "--accent", hex: "#287ca4" },
  { name: "Highlight", token: "--accent-2", hex: "#488cc4" },
  { name: "Lines", token: "--line", hex: "#d2e1e9", dark: true },
  { name: "Box", token: "--letter", hex: "#eaf6fd", dark: true },
  { name: "Page", token: "--paper", hex: "#f6fbfd", dark: true },
];

// The choices behind the look, in plain words.
const CHOICES = [
  "The few icons are Phosphor, drawn as inline SVGs instead of loading an icon font.",
  "Maths is typeset with KaTeX and diagrams with Mermaid, both coloured from the same palette.",
];

type Credit = { name: string; href: string; use: string };

// The open-source styling pieces behind the look.
const CREDITS: Credit[] = [
  { name: "Tailwind CSS", href: "https://tailwindcss.com", use: "styling" },
  { name: "Tailwind Typography", href: "https://github.com/tailwindlabs/tailwindcss-typography", use: "blog and note text" },
  { name: "KaTeX", href: "https://katex.org", use: "maths typesetting and the Computer Modern font" },
  { name: "Mermaid", href: "https://mermaid.js.org", use: "diagrams" },
  { name: "Phosphor Icons", href: "https://phosphoricons.com", use: "icons" },
];

const LINK = "text-blue-700 underline decoration-gray-300 underline-offset-4 transition-colors hover:decoration-blue-700";

export default function DesignPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col items-center font-sans">
      <main className="flex w-full flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-8 lg:px-16">
        <section className="w-full max-w-3xl">
          <div className="border border-line bg-letter px-4 py-3 text-sm leading-6 text-gray-700">
            These are the fonts and colors I&apos;ve used on this site. I am going for simple design choices.
          </div>

          {/* Type specimen: one line per font, every sample at the same size so the faces compare directly. */}
          <div className="mt-6 divide-y divide-line border border-gray-200 bg-white" aria-label="Fonts used on this site">
            <SpecimenRow use="Titles">
              <p className="font-serif text-2xl font-heading tracking-heading text-heading">Source Serif 4</p>
            </SpecimenRow>
            <SpecimenRow use="Body">
              <p className="text-2xl text-gray-900">Source Sans 3</p>
            </SpecimenRow>
            <SpecimenRow use="Code">
              <p className="font-mono text-2xl text-gray-900">Courier New</p>
            </SpecimenRow>
            <SpecimenRow use="Math">
              <p
                className="text-2xl text-gray-900"
                dangerouslySetInnerHTML={{
                  __html: KATEX(
                    // Stokes' theorem.
                    "\\iint_{S} (\\nabla \\times \\mathbf{F}) \\cdot d\\mathbf{S} = \\oint_{\\Gamma} \\mathbf{F} \\cdot d\\boldsymbol{\\Gamma}",
                  ),
                }}
              />
            </SpecimenRow>
          </div>

          <div className="mt-6 border border-gray-200 bg-white p-4 sm:p-6">
            <ColorStrip colors={COLORS} />
          </div>

          <div className="mt-6 border border-gray-200 bg-white p-4 text-sm leading-6 text-gray-700 sm:p-6">
            <h2 className="font-serif text-lg font-bold text-heading">Design choices</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {CHOICES.map((choice) => (
                <li key={choice}>{choice}</li>
              ))}
            </ul>
          </div>

          <div className="mt-6 border border-gray-200 bg-white p-4 text-sm leading-6 text-gray-700 sm:p-6">
            <h2 className="font-serif text-lg font-bold text-heading">Built with</h2>
            <ul className="mt-2 space-y-0.5">
              {CREDITS.map((item) => (
                <li key={item.name}>
                  <a href={item.href} target="_blank" rel="noreferrer" className={LINK}>
                    {item.name}
                  </a>
                  <span className="text-gray-500"> · {item.use}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

/** One specimen line: what the font is used for on the left, the sample on the right. */
function SpecimenRow({ use, children }: { use: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
      <div className="shrink-0 sm:w-48">
        <p className="text-sm text-gray-900">{use}</p>
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
