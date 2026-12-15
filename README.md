# Medi Lexi

**v1.309** · [interlexi.com/medical](https://interlexi.com/medical) · Built by [372dev](https://github.com/372dev)

A multilingual medical terminology reference and study platform for students, medical interpreters, and translators. A structured glossary plus flashcards, word-part breakdowns, and certification-style practice exams.

- **1,500+ medical terms** — English, Korean, and French, with abbreviations, definitions, specialties, and importance levels
- **600+ word parts** — prefixes, roots, and suffixes with examples
- **Practice + timed exams** over a curated word-part question bank
- Flashcards (study & quiz) · day / night theme · IME-safe fuzzy search

Built with Next.js 14 (App Router), TypeScript, Fuse.js, and Supabase. Auto-deploys to Vercel on every push. The canonical domain is interlexi.com, with the glossary under `/medical`; the old medilexi.vercel.app address 301-redirects there path for path.

---

## Local development

```bash
git clone https://github.com/372dev/medilexi
cd medilexi
npm ci
npm run dev
```

Open [http://localhost:3000/medical](http://localhost:3000/medical)

---

© 2026 Medi Lexi · All rights reserved
