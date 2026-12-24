import { memo } from "react";
import {
  bibliography,
  formatCitationContributors,
  formatCitationTitle,
} from "../utils/bibliography.js";
import { getSourceLink } from "../utils/sourceLinks.js";
import { isAmazonAssociateUrl } from "../utils/amazonAssociates.js";

const firstContributor = (entry) => entry.authors?.[0] || entry.editors?.[0] || "";

function BibliographyEntry({ entry, isEnglish }) {
  const href = getSourceLink(entry.key);
  const names = formatCitationContributors(entry, { english: isEnglish });
  const title = [formatCitationTitle(entry), entry.note].filter(Boolean).join(" — ");
  const { year, journal, volume, issue, pages, publisher } = entry;
  const article = entry.type === "article" || !!journal;
  const authorYear = isEnglish
    ? [names, year && "(" + year + ")"].filter(Boolean).join(". ")
    : names + (year ? "（" + year + "）" : "");
  const lead = article ? authorYear : names;
  const number = volume && issue ? volume + "(" + issue + ")" : volume || issue;
  const journalInfo = [journal, number].filter(Boolean).join(", ");
  const publication = article
    ? [journalInfo, pages && (isEnglish ? "pp. " + pages : pages)]
        .filter(Boolean).join(isEnglish ? ", " : ": ")
    : [publisher, year, pages].filter(Boolean).join(", ");

  return (
    <li className="flex items-start leading-normal">
      <span aria-hidden="true" className="text-slate-400 mr-2 mt-0.5">•</span>
      <div className="text-slate-700 dark:text-slate-300">
        {lead && lead + (article && !isEnglish ? " " : ". ")}
        {href ? (
          <a
            href={href}
            target="_blank"
            rel={isAmazonAssociateUrl(href) ? "sponsored noopener noreferrer" : "noopener noreferrer"}
            className="underline decoration-slate-300 hover:decoration-slate-500 hover:text-emerald-600 transition-colors"
          >
            {title}
          </a>
        ) : title}
        {publication && ". " + publication}.
      </div>
    </li>
  );
}

const BibliographyList = memo(function BibliographyList({ isEnglish = false }) {
  const collator = new Intl.Collator(isEnglish ? "en" : "ja", { sensitivity: "base" });
  const sorted = [...bibliography].sort((a, b) =>
    collator.compare(firstContributor(a), firstContributor(b)),
  );
  return (
    <ul id="bibliography-list" className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
      {sorted.map((entry) => (
        <BibliographyEntry key={entry.key} entry={entry} isEnglish={isEnglish} />
      ))}
    </ul>
  );
});

export default BibliographyList;
