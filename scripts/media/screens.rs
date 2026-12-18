// This example runs against an isolated copy of the app at build time.
// App::default uses bundled sample data. Do not start the sync runtime.
use ratatui::{
    backend::TestBackend,
    style::{Color, Modifier},
    Terminal,
};
use tokenuse::{
    app::{App, Page, Period},
    data, ui,
};

fn rgb(color: Color, default: &str) -> String {
    match color {
        Color::Rgb(r, g, b) => format!("#{r:02x}{g:02x}{b:02x}"),
        _ => default.to_owned(),
    }
}

// Use only the built-in dashboard. Never start the archive or read a session.
fn sample_reports(app: &App) {
    use tokenuse::{
        app::{DataSource, ModelFilter, SortMode, Tool},
        reports::{write_sample_batch_to_dir, ReportBatchRequest, ReportFormat, ReportScope},
    };
    assert!(matches!(app.source, DataSource::Sample));
    let scope = ReportScope::AllProjects;
    let period = Period::Week;
    let dashboard = app.dashboard_for(
        period,
        Tool::All,
        &scope.project_filter(),
        &ModelFilter::All,
        SortMode::Spend,
    );
    let root = std::path::Path::new("reports");
    for redacted in [false, true] {
        let request = ReportBatchRequest {
            period,
            scope: scope.clone(),
            redacted,
            formats: vec![
                ReportFormat::Svg,
                ReportFormat::Html,
                ReportFormat::Pdf,
                ReportFormat::Xlsx,
            ],
        };
        let stem = if redacted { "sample-redacted" } else { "sample" };
        let files = write_sample_batch_to_dir(root, &request, &dashboard, &app.currency(), "sample")
            .expect("generate website sample reports");
        for file in files {
            let target = root.join(stem).with_extension(file.path.extension().unwrap());
            std::fs::rename(file.path, target).unwrap();
        }
    }
}

fn main() {
    let mut app = App::default();
    app.paths = tokenuse::config::ConfigPaths::new("~/.config/tokenuse".into());
    sample_reports(&app);
    let samples = serde_json::json!({
        "simulation": app.comparison(Some("claude-opus-5-5")),
        "changes": app.comparison(None),
        "analytics": app.analytics_for(app.period,app.tool,&app.project_filter),
        "coach": data::coach_sample(app.period),
        "projects": app.project_index(),
        "models": Period::ALL.map(|p|app.model_index(p)),
        "sessions": app.session_options(),
        "usage": app.usage_for(app.tool,app.sort)
    });
    std::fs::write("samples.json", samples.to_string()).unwrap();
    for (name, page) in [
        ("overview", Page::Overview),
        ("deep-dive", Page::DeepDive),
        ("usage", Page::Usage),
        ("coach", Page::Coach),
        ("scrollback", Page::Scrollback),
        ("session", Page::Session),
        ("config", Page::Config),
    ] {
        app.page = page;
        app.period = if page == Page::Usage {
            Period::Today
        } else {
            Period::Week
        };
        if page == Page::Session {
            app.session_view =
                data::session_detail("sample:0", app.period, app.sort, &app.currency());
            assert!(app.session_view.is_some());
        }
        if page == Page::Scrollback {
            use tokenuse::search::{
                SearchMatch, SearchResults, SessionSearchResult, SnippetPart, SnippetRole,
            };
            app.scrollback.query = "calendar".into();
            let sessions: Vec<_> = [
                (
                    "northstar",
                    "codex",
                    "Fix the ",
                    " range across month boundaries.",
                ),
                (
                    "atlas-api",
                    "claude-code",
                    "Add a ",
                    " endpoint with a date filter.",
                ),
                ("docs", "codex", "Document the ", " keyboard shortcuts."),
                (
                    "orbit-cli",
                    "gemini",
                    "Show weekly totals in the ",
                    " view.",
                ),
            ]
            .into_iter()
            .enumerate()
            .map(|(i, (project, tool, before, after))| SessionSearchResult {
                key: format!("{tool}:demo-{i}"),
                session_id: format!("demo-{i}"),
                tool: tool.into(),
                project: project.into(),
                last_timestamp: Some(format!("2026-12-{}T11:38:10Z", 16 - i)),
                cost_usd: 1.20,
                cost: "$1.20".into(),
                match_count: 1,
                prompt_only: false,
                matches: vec![SearchMatch {
                    dedup_key: format!("m-{i}"),
                    timestamp: None,
                    role: SnippetRole::User,
                    snippet: vec![
                        SnippetPart {
                            text: before.into(),
                            hit: false,
                        },
                        SnippetPart {
                            text: "calendar".into(),
                            hit: true,
                        },
                        SnippetPart {
                            text: after.into(),
                            hit: false,
                        },
                    ],
                }],
            })
            .collect();
            app.scrollback.results = Some(SearchResults {
                query: "calendar".into(),
                total_sessions: sessions.len() as u64,
                sessions,
            });
        }
        let mut terminal = Terminal::new(TestBackend::new(174, 60)).unwrap();
        terminal.draw(|frame| ui::render(frame, &app)).unwrap();
        let cells: Vec<_> = terminal
            .backend()
            .buffer()
            .content()
            .iter()
            .map(|c| {
                (
                    c.symbol(),
                    rgb(c.fg, "#cbd4f2"),
                    rgb(c.bg, "#202438"),
                    c.modifier.contains(Modifier::BOLD),
                    c.modifier.contains(Modifier::UNDERLINED),
                )
            })
            .collect();
        println!(
            "{}",
            serde_json::json!({"name":name,"cols":174,"rows":60,"cells":cells})
        );
    }
}
