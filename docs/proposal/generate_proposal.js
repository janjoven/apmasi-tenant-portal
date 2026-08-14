const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, AlignmentType, PageOrientation,
  LevelFormat, convertInchesToTwip, VerticalAlign, PageBreak
} = require("docx");

const BRAND = "2F5D8A";      // navy/blue accent
const BRAND_LIGHT = "EAF1F8";
const GREY = "666666";

const numbering = {
  config: [
    {
      reference: "bullet-list",
      levels: [
        { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: convertInchesToTwip(0.35), hanging: convertInchesToTwip(0.2) } } } },
      ],
    },
  ],
};

function h1(text) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 320, after: 160 } });
}
function h2(text) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } });
}
function body(text, opts = {}) {
  return new Paragraph({ children: [new TextRun({ text, ...opts })], spacing: { after: 140 } });
}
function bullet(text, bold) {
  return new Paragraph({
    numbering: { reference: "bullet-list", level: 0 },
    children: [new TextRun({ text, bold: !!bold })],
    spacing: { after: 60 },
  });
}
function hr() {
  return new Paragraph({
    border: { bottom: { color: "CCCCCC", space: 1, style: BorderStyle.SINGLE, size: 6 } },
    spacing: { after: 200 },
  });
}

function cell(text, opts = {}) {
  const { width, bold, shade, align, color } = opts;
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    shading: shade ? { type: ShadingType.CLEAR, fill: shade } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    children: [new Paragraph({
      alignment: align || AlignmentType.LEFT,
      children: [new TextRun({ text, bold: !!bold, color })],
    })],
  });
}

const TABLE_WIDTH = 9360; // 6.5in usable width at 1440 twips/in on Letter w/ 1in margins

// ---------- Pricing table ----------
const priceColWidths = [4200, 2000, 3160];
const priceTable = new Table({
  width: { size: TABLE_WIDTH, type: WidthType.DXA },
  columnWidths: priceColWidths,
  rows: [
    new TableRow({
      tableHeader: true,
      children: [
        cell("Phase", { width: priceColWidths[0], bold: true, shade: BRAND, color: "FFFFFF" }),
        cell("% of Contract", { width: priceColWidths[1], bold: true, shade: BRAND, color: "FFFFFF", align: AlignmentType.CENTER }),
        cell("Amount (PHP)", { width: priceColWidths[2], bold: true, shade: BRAND, color: "FFFFFF", align: AlignmentType.RIGHT }),
      ],
    }),
    new TableRow({
      children: [
        cell("Phase 1 — Mobilization, Installation & Server Setup", { width: priceColWidths[0], shade: BRAND_LIGHT }),
        cell("50%", { width: priceColWidths[1], align: AlignmentType.CENTER, shade: BRAND_LIGHT }),
        cell("₱175,000.00", { width: priceColWidths[2], align: AlignmentType.RIGHT, shade: BRAND_LIGHT }),
      ],
    }),
    new TableRow({
      children: [
        cell("Phase 2 — System Development, Integration & Deployment", { width: priceColWidths[0] }),
        cell("50%", { width: priceColWidths[1], align: AlignmentType.CENTER }),
        cell("₱175,000.00", { width: priceColWidths[2], align: AlignmentType.RIGHT }),
      ],
    }),
    new TableRow({
      children: [
        cell("TOTAL PROJECT COST", { width: priceColWidths[0], bold: true, shade: "D9E4F1" }),
        cell("100%", { width: priceColWidths[1], bold: true, align: AlignmentType.CENTER, shade: "D9E4F1" }),
        cell("₱350,000.00", { width: priceColWidths[2], bold: true, align: AlignmentType.RIGHT, shade: "D9E4F1" }),
      ],
    }),
  ],
});

// ---------- Deliverables table (Phase 1) ----------
function phaseTable(rows) {
  const w = [9360];
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA },
    columnWidths: w,
    rows: rows.map((r) => new TableRow({
      children: [new TableCell({
        width: { size: w[0], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new Paragraph({
          numbering: { reference: "bullet-list", level: 0 },
          children: [new TextRun({ text: r })],
        })],
      })],
    })),
  });
}

const doc = new Document({
  numbering,
  styles: {
    default: {
      document: { run: { font: "Calibri", size: 22 } }, // 11pt
    },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 30, bold: true, color: BRAND, font: "Calibri" },
        paragraph: { spacing: { before: 320, after: 160 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, color: "1F3B57", font: "Calibri" },
        paragraph: { spacing: { before: 220, after: 100 }, outlineLevel: 1 } },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: 12240, height: 15840 }, // US Letter
          margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
        },
      },
      children: [
        // ---- Title block ----
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 40 },
          children: [new TextRun({ text: "PROJECT PROPOSAL", bold: true, size: 44, color: BRAND })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 40 },
          children: [new TextRun({ text: "APPMASI Tenant Portal", bold: true, size: 32, color: "1F3B57" })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 300 },
          children: [new TextRun({ text: "PWA Lease Management Portal — ERPNext (Frappe) Integration", italics: true, size: 22, color: GREY })],
        }),

        (() => {
          const w = [2200, 7160];
          const row = (label, value) => new TableRow({
            children: [
              cell(label, { width: w[0], bold: true, shade: "F4F6F8" }),
              cell(value, { width: w[1] }),
            ],
          });
          return new Table({
            width: { size: TABLE_WIDTH, type: WidthType.DXA },
            columnWidths: w,
            borders: {
              top: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
              bottom: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
              left: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
              right: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
              insideVertical: { style: BorderStyle.SINGLE, size: 2, color: "DDDDDD" },
            },
            rows: [
              row("Prepared for", "APPMASI"),
              row("Prepared by", "Trident Code"),
              row("Date", "August 12, 2026"),
              row("Project", "APPMASI Tenant Portal — Lease Management System (PWA + ERPNext Integration)"),
              row("Total Investment", "₱350,000.00 (Philippine Peso)"),
            ],
          });
        })(),

        new Paragraph({ spacing: { before: 300 }, children: [] }),
        hr(),

        // ---- 1. Executive Summary ----
        h1("1. Executive Summary"),
        body(
          "This proposal outlines the scope, phased delivery plan, and investment required to build the APPMASI Tenant Portal — a mobile-installable Progressive Web App (PWA) that gives lease tenants self-service visibility into their dues and payment history, allows submission of proof-of-payment, and enables a dedicated “Utility Site Officer” role to submit utility meter readings with photo proof."
        ),
        body(
          "The portal is a thin client over APPMASI's existing ERPNext (Frappe) system of record, the custom “Lease Management System” app. The engagement covers server mobilization and setup, backend (ERPNext/Frappe) customization, a Node.js push-notification middleware, and the tenant-facing/officer-facing PWA itself."
        ),

        // ---- 2. Project Scope ----
        h1("2. Project Scope"),
        h2("2.1 System Components"),
        bullet("PWA (React + Vite + Tailwind CSS) — installable app for Tenants and Utility Site Officers, with offline app-shell caching."),
        bullet("Node.js Middleware — Web Push (VAPID) notification service, triggered by ERPNext scheduled jobs and document events."),
        bullet("ERPNext / Frappe Backend — custom Doctypes, role & permission setup, whitelisted API methods, and scheduled jobs, built on top of the existing “Lease Management System” app."),

        h2("2.2 Key Features"),
        bullet("Tenant login via Frappe native session authentication (portal Website Users with custom Roles)."),
        bullet("Dashboard with upcoming/overdue dues summary."),
        bullet("Rent dues and Utility dues views (Electricity / Water / Internet)."),
        bullet("Payment history / transaction log."),
        bullet("Proof-of-payment upload, attached directly to a Lessee Payment record (status: Pending review)."),
        bullet("Utility Site Officer role: meter reading submission with required photo proof."),
        bullet("In-app Announcements (published by admin, filtered by audience — all tenants, all officers, specific property/unit)."),
        bullet("Push notification opt-in: due-date reminders, disconnection notices, and announcement broadcasts."),
        bullet("APPMASI branding: logo, crane-orange / water-blue color theme applied across the app, manifest icons, and push notification icons."),

        // ---- 3. Phased Implementation & Investment ----
        h1("3. Phased Implementation & Investment"),
        body("The engagement is delivered in two (2) phases. Each phase is reviewed and accepted before invoicing."),

        h2("Phase 1 — Mobilization, Installation & Server Setup (50%)"),
        phaseTable([
          "Project kickoff, requirements validation, and confirmation of existing ERPNext data model (Lease, Lease Billing Statement, Lessee Payment, Customer/Property/Unit doctypes).",
          "Server / VPS provisioning and hardening.",
          "ERPNext (Frappe) bench installation and configuration on the target server.",
          "Installation of the existing “Lease Management System” custom app onto the bench site.",
          "Environment setup: development, staging, and production.",
          "Domain pointing, SSL certificate, and reverse-proxy (nginx) configuration.",
          "Base role and permission scaffolding for Tenant and Utility Site Officer portal roles.",
          "PWA and Middleware project scaffolding, repository setup, and deployment pipeline configuration.",
        ]),

        h2("Phase 2 — System Development, Integration & Deployment (50%)"),
        phaseTable([
          "Custom Doctype development: Utility Reading, Announcement, Push Subscription.",
          "Whitelisted API development for tenant-facing dues, payment history, and utility dues (server-side business logic, filter-tamper safe).",
          "PWA feature development: login, dashboard, rent/utility dues, payment history, proof-of-payment upload, officer meter-reading upload, announcements, notification settings.",
          "Branding and UI styling: Tailwind theme built from APPMASI brand colors, logo integration across app shell, login screen, and push icons.",
          "Node.js middleware: /subscribe, /notify, and /notify/broadcast endpoints for Web Push delivery.",
          "Scheduled jobs: due-date reminders, disconnection notices, and announcement broadcast triggers.",
          "Quality assurance across both Tenant and Utility Site Officer roles, end-to-end testing, and bug fixing.",
          "Production deployment and go-live support.",
          "Basic user training and handover documentation.",
        ]),

        h2("Investment Summary"),
        priceTable,
        new Paragraph({ spacing: { after: 200 } }),

        // ---- 4. Payment Terms ----
        h1("4. Payment Terms"),
        bullet("Phase 1 (₱175,000.00) — due upon signing of this proposal / notice to proceed, prior to mobilization."),
        bullet("Phase 2 (₱175,000.00) — due upon completion of development and successful User Acceptance Testing (UAT), prior to production go-live."),
        bullet("All amounts are in Philippine Peso (₱) and exclusive of applicable taxes unless otherwise stated."),

        // ---- 5. Assumptions & Exclusions ----
        h1("5. Assumptions & Exclusions"),
        bullet("Client (APPMASI) provides access to the existing ERPNext “Lease Management System” app/source and confirms field names on Lease Billing Statement and Lessee Payment doctypes."),
        bullet("Client provides the crane-and-buildings logo/branding assets, or approves the placeholder assets during Phase 2."),
        bullet("Server/VPS hosting subscription, domain registration, and SSL certificate costs (if not already owned by the client) are billed separately and are not included in this quotation."),
        bullet("Scope covers the features listed in Section 2.2. Additional features or Doctypes requested outside this scope will be quoted separately."),
        bullet("Client to designate a point of contact for requirements clarification and UAT sign-off within each phase."),

        // ---- 6. Timeline ----
        h1("6. Indicative Timeline"),
        bullet("Phase 1 — Mobilization, Installation & Server Setup: 1–2 weeks from notice to proceed."),
        bullet("Phase 2 — System Development, Integration & Deployment: 6–8 weeks from Phase 1 completion."),
        body("Final timeline to be confirmed at project kickoff based on requirements validation."),

        // ---- 7. Approval ----
        h1("7. Approval"),
        body("By signing below, both parties agree to the scope, phased delivery, and investment outlined in this proposal."),
        new Paragraph({ spacing: { before: 300 } }),

        (() => {
          const w = [4680, 4680];
          return new Table({
            width: { size: TABLE_WIDTH, type: WidthType.DXA },
            columnWidths: w,
            borders: {
              top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: w[0], type: WidthType.DXA }, children: [
                    new Paragraph({ spacing: { before: 600 }, border: { top: { style: BorderStyle.SINGLE, size: 4, color: "888888" } } }),
                    new Paragraph({ text: "Trident Code (Service Provider)", spacing: { before: 80 } }),
                    new Paragraph({ text: "Name / Signature / Date", children: [new TextRun({ text: "Name / Signature / Date", color: GREY, italics: true })] }),
                  ] }),
                  new TableCell({ width: { size: w[1], type: WidthType.DXA }, children: [
                    new Paragraph({ spacing: { before: 600 }, border: { top: { style: BorderStyle.SINGLE, size: 4, color: "888888" } } }),
                    new Paragraph({ text: "APPMASI (Client)", spacing: { before: 80 } }),
                    new Paragraph({ children: [new TextRun({ text: "Name / Signature / Date", color: GREY, italics: true })] }),
                  ] }),
                ],
              }),
            ],
          });
        })(),
      ],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  require("fs").writeFileSync(__dirname + "/APPMASI_Tenant_Portal_Proposal.docx", buf);
  console.log("done");
});
