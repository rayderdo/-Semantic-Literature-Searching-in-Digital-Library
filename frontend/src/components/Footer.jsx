import { useState, useEffect } from "react";
import { getReady } from "../api/client";

const TEAM_MEMBERS = [
  {
    role: "Frontend and Audit",
    name: "Malinkina Ekaterina",
    degree: "BSc Computer Science (Design)",
    university: "Itkutsk State University, Russia",
    git: "malinkinaka-boop",
    email: "makinkinae@gmail.com",
    wechat: "m411nk1n4",
  },
  {
    role: "Backend API",
    name: "Muhammad Yasir Imam",
    degree: "MS Software Engineering",
    university: "Beijing Institute of Technology",
    git: "muhammadyasirimam",
    email: "imam.muhammadyasir@bit.edu.cn",
    wechat: "myasirimam",
  },
  {
    role: "Search Embedding",
    name: "Maple 付博文",
    degree: "BSc Computer Science",
    university: "Beijing Institute of Technology",
    git: "Map1ePoi",
    email: "15904541906@163.com",
    wechat: "ff2005118ff",
  },
  {
    role: "Database & Ingestion",
    name: "Juliette Rey",
    degree: "MS Computer Science",
    university: "ESME, France",
    git: "juliette01rey",
    email: "juliette.rey@esme.fr",
    wechat: "juliette01xr",
  },
  {
    role: "Analytics & Documentation",
    name: "Alina Blinova",
    degree: "BS Multimedia Journalism",
    university: "Innopolis University, Russia",
    git: "rayderdo",
    email: "alinka.blinova-1720@mail.ru",
    wechat: "wxid_pabf1e0jhi1m12",
  },
];

export default function Footer() {
  const [workCount, setWorkCount] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getReady({ signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (typeof data?.work_count === "number") {
          setWorkCount(data.work_count);
        }
      })
      .catch(() => {
        // Backend unreachable — footer falls back to wording without a count.
      });
    return () => controller.abort();
  }, []);

  const paperCountText =
    workCount !== null
      ? `${workCount.toLocaleString("en-US")} papers`
      : "papers";

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <section className="footer-section">
          <h3 className="footer-heading">About this project</h3>
          <p className="footer-description">
            <strong className="footer-app-name">Academic Papers: Semantic Search</strong>{" "}
            is a digital library that helps students and researchers discover relevant literature through semantic search. Unlike traditional keyword matching, it retrieves papers whose content is conceptually related to your query — making academic discovery faster, smarter, and more intuitive.
          </p>
        </section>

        <section className="footer-section">
          <h3 className="footer-heading">Our team</h3>
          <div className="team-grid">
            {TEAM_MEMBERS.map((m, i) => (
              <div key={i} className="team-member">
                <div className="team-header">
                  {m.role && <p className="team-role">{m.role}</p>}
                  <p className="team-name">{m.name}</p>
                  {m.degree && <p className="team-degree">{m.degree}</p>}
                  {m.university && <p className="team-university">{m.university}</p>}
                </div>
                <div className="team-contacts">
                  {m.git && <p>Git: {m.git}</p>}
                  {m.email && <p>e-mail: {m.email}</p>}
                  {m.wechat && <p>WeChat: {m.wechat}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="footer-section">
          <h3 className="footer-heading">Our Git repository</h3>
          <a
            href="https://github.com/rayderdo/-Semantic-Literature-Searching-in-Digital-Library"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-git-link"
          >
            https://github.com/rayderdo/-Semantic-Literature-Searching-in-Digital-Library
          </a>
          <p className="footer-description">
            This web app is an academic team project created as a final assignment for the Content Management and Digital Library course. The database currently contains {paperCountText}, selected from the 25,000 most popular Computer Science papers from 2018 to 2025 in OpenAlex.
          </p>
          <div className="footer-institution">
            <p>Beijing Institute of Technology</p>
            <p>2026</p>
          </div>
        </section>
      </div>
    </footer>
  );
}