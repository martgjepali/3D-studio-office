import { ArrowUpRight, BookMarked, Download } from "lucide-react";

const cv = "/Mart-Gjepali-CV.pdf";

export function CvLinks() {
  return (
    <div className="cvLinks">
      <a
        href={cv}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View CV (PDF, opens in a new tab)"
      >
        View CV <ArrowUpRight size={16} />
      </a>
      <a href={cv} download>
        <Download size={16} /> Download CV
      </a>
    </div>
  );
}

const projects = [
  {
    title: "KMG Shuttles",
    description: "Hop-on, hop-off routes in Saranda",
    url: "https://www.kmgshuttles.al/",
  },
  {
    title: "Delfino Mobility",
    description: "Premium car showroom",
    url: "https://delfinomobility.al/",
  },
  {
    title: "DocEvents",
    description: "Event discovery and ticketing",
    url: "https://docevents.eu/",
  },
  {
    title: "KS Tirana",
    description: "Tirana sports club",
    url: "https://ks-tirana-web-alpha.vercel.app/",
  },
  {
    title: "VB Dance Studio",
    description: "Ballet and dance classes for children",
    url: "https://vbdancestudio.vercel.app/",
  },
  {
    title: "Vanesa Gega",
    description: "Personal training for women in Tirana",
    url: "https://vanesa-gega-personal-training-webap.vercel.app/",
  },
];

export function Projects() {
  return (
    <section className="projects" aria-label="Live projects">
      <div className="projectHeading">
        <strong>Mart Gjepali</strong>
        <span>Senior software developer · Python, Java & JavaScript</span>
        <CvLinks />
      </div>
      <div className="projectTitle">
        Live projects <span>{projects.length}</span>
      </div>
      <div className="projectGrid">
        {projects.map(({ title, description, url }) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={title + " (opens in a new tab)"}
          >
            <strong>
              <BookMarked size={15} />
              {title}
              <ArrowUpRight size={16} />
            </strong>
            <span>{description}</span>
            <small>Live site</small>
          </a>
        ))}
      </div>
    </section>
  );
}
