import { NextRequest, NextResponse } from "next/server";

/**
 * Converts a Google Sheets share/edit/pub URL into a direct CSV download URL.
 * Supports:
 * - https://docs.google.com/spreadsheets/d/{id}/edit?gid={gid}#gid={gid}
 * - https://docs.google.com/spreadsheets/d/{id}/export?format=csv&gid={gid}
 * - https://docs.google.com/spreadsheets/d/e/{pubId}/pub?output=csv
 */
function toGoogleSheetsCsvUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.hostname !== "docs.google.com") {
    return null;
  }

  if (!parsed.pathname.startsWith("/spreadsheets/")) {
    return null;
  }

  // Already a published CSV URL (/pub?output=csv)
  if (parsed.pathname.includes("/pub")) {
    parsed.searchParams.set("output", "csv");
    return parsed.toString();
  }

  // Standard spreadsheet ID URL: /spreadsheets/d/{id}/...
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) {
    return null;
  }

  const sheetId = match[1];
  // Extract gid from query string or hash (#gid=...)
  let gid = parsed.searchParams.get("gid");
  if (!gid && parsed.hash) {
    const hashMatch = parsed.hash.match(/gid=(\d+)/);
    if (hashMatch) {
      gid = hashMatch[1];
    }
  }

  const exportUrl = new URL(
    `https://docs.google.com/spreadsheets/d/${sheetId}/export`,
  );
  exportUrl.searchParams.set("format", "csv");
  if (gid) {
    exportUrl.searchParams.set("gid", gid);
  }
  return exportUrl.toString();
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Thiếu tham số url của Google Sheets." },
      { status: 400 },
    );
  }

  const csvUrl = toGoogleSheetsCsvUrl(rawUrl);
  if (!csvUrl) {
    return NextResponse.json(
      {
        error:
          "Đường dẫn không hợp lệ. Vui lòng dán link Google Sheets (docs.google.com/spreadsheets/...).",
      },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(csvUrl, {
      headers: {
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Không thể tải Google Sheets (HTTP ${response.status}). Hãy đảm bảo trang tính đã được chia sẻ công khai hoặc publish dạng CSV.`,
        },
        { status: response.status === 404 ? 404 : 502 },
      );
    }

    const csvText = await response.text();

    // Guard against Google login HTML page when sheet is private
    if (
      csvText.trim().startsWith("<!DOCTYPE html") ||
      csvText.trim().startsWith("<html")
    ) {
      return NextResponse.json(
        {
          error:
            "Trang tính đang ở chế độ riêng tư. Vui lòng bật quyền 'Bất kỳ ai có đường liên kết đều có thể xem' hoặc Publish to web (CSV).",
        },
        { status: 403 },
      );
    }

    return new NextResponse(csvText, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Lỗi kết nối tới Google Sheets.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
