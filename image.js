// 表をPNGにする。配置の計算(layout)はDOMに触れず、描画(draw)と保存(saveTable)が端。
(function (root) {
  const PAD_X = 22, PAD_Y = 14, LINE = 1.35, TITLE_H = 52;
  const BODY = 20, SMALL = 14, TITLE = 15;
  const SCALE = 2;

  // セルの文字を、先頭行=本文・2行目以降=小さい行にする(表の見出しの日付など)
  function lines(text, head) {
    const weight = head ? 500 : 600;
    return String(text).split("\n").map((line, i) => ({ text: line, size: i ? SMALL : BODY, weight }));
  }

  // cell = { text, rowspan }。null は左上のセルに覆われている場所。
  // table = { title, head: [cell], rows: [[cell | null]] }
  function layout(table, measure) {
    const grid = [[...table.head.map((cell) => ({ ...cell, head: true }))], ...table.rows];
    const linesOf = (cell) => lines(cell.text, cell.head);
    const widthOf = (cell) => Math.max(...linesOf(cell).map((line) => measure(line.text, line)));
    const heightOf = (cell) => linesOf(cell).reduce((sum, line) => sum + line.size * LINE, 0);
    const span = (cell) => cell.rowspan || 1;
    const colW = table.head.map((_, c) => Math.max(...grid.map((row) => (row[c] ? widthOf(row[c]) : 0))) + PAD_X * 2);
    // 縦に結合したセルは複数行の高さを持つので、1行の高さは決めない
    const rowH = grid.map((row) => Math.max(0, ...row.map((cell) => (cell && span(cell) === 1 ? heightOf(cell) : 0))) + PAD_Y * 2);
    const xs = [0]; colW.forEach((w) => xs.push(xs.at(-1) + w));
    const ys = [TITLE_H]; rowH.forEach((h) => ys.push(ys.at(-1) + h));
    const cells = [];
    grid.forEach((row, r) => row.forEach((cell, c) => {
      if (!cell) return;
      cells.push({
        x: PAD_X + xs[c], y: ys[r], w: colW[c], h: ys[r + span(cell)] - ys[r],
        head: !!cell.head, lines: linesOf(cell),
      });
    }));
    const tableW = xs.at(-1), tableH = ys.at(-1) - TITLE_H;
    const titleW = measure(table.title, { text: table.title, size: TITLE, weight: 500 });
    return {
      width: Math.max(tableW, titleW) + PAD_X * 2,
      height: TITLE_H + tableH + PAD_Y,
      title: { text: table.title, x: PAD_X, y: TITLE_H / 2 },
      table: { x: PAD_X, y: TITLE_H, w: tableW, h: tableH },
      cells,
    };
  }

  function draw(ctx, l, theme) {
    ctx.fillStyle = theme.surface;
    ctx.fillRect(0, 0, l.width, l.height);
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${TITLE}px ${theme.font}`;
    ctx.fillText(l.title.text, l.title.x, l.title.y);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(l.table.x, l.table.y, l.table.w, l.table.h);
    ctx.lineWidth = 1;
    l.cells.forEach((cell) => {
      if (cell.head) {
        ctx.fillStyle = theme.headBg;
        ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      }
      ctx.strokeStyle = theme.border;
      ctx.strokeRect(cell.x + 0.5, cell.y + 0.5, cell.w - 1, cell.h - 1);
      let top = cell.y + (cell.h - cell.lines.reduce((sum, line) => sum + line.size * LINE, 0)) / 2;
      cell.lines.forEach((line, i) => {
        const h = line.size * LINE;
        ctx.fillStyle = i ? theme.muted : theme.ink;
        ctx.font = `${line.weight} ${line.size}px ${theme.font}`;
        ctx.fillText(line.text, cell.x + PAD_X, top + h / 2);
        top += h;
      });
    });
  }

  // 色は style.css の変数から取る。テーマを切り替えても、そのときの見た目で画像を作る
  function theme() {
    const style = getComputedStyle(document.documentElement);
    const value = (name) => style.getPropertyValue(name).trim();
    return {
      surface: value("--surface"), bg: value("--table-bg"), border: value("--table-border"),
      headBg: value("--table-head-bg"), ink: value("--ink"), muted: value("--muted"), font: value("--data-font"),
    };
  }

  // <br> は改行、<small> は小さい行にして、画面の見た目に近い文字列にする
  function cellText(cell) {
    const clone = cell.cloneNode(true);
    clone.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    clone.querySelectorAll("small").forEach((small) => small.replaceWith(`\n${small.textContent}`));
    return clone.textContent.replace(/\n\s*\n/g, "\n").trim();
  }

  // 行のセル(rowspan 付き)を、rowspan を保った格子に広げる。覆われた場所は null
  function expand(rows) {
    const grid = [];
    rows.forEach((cells, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      cells.forEach((cell) => {
        while (grid[r][c] !== undefined) c += 1;
        grid[r][c] = cell;
        for (let i = 1; i < (cell.rowspan || 1); i += 1) {
          grid[r + i] = grid[r + i] || [];
          grid[r + i][c] = null;
        }
        c += 1;
      });
    });
    const cols = Math.max(...grid.map((row) => row.length));
    const filled = grid.map((row) => Array.from({ length: cols }, (_, c) => (row[c] === undefined ? { text: "" } : row[c])));
    return { head: filled[0], rows: filled.slice(1) };
  }

  // 画面の表を、1行目を見出しにした格子にする
  function tableData(table) {
    return expand([...table.rows].map((row) => [...row.cells].map((el) => ({ text: cellText(el), rowspan: el.rowSpan || 1 }))));
  }

  function render(table) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const colors = theme();
    const measure = (text, line) => {
      ctx.font = `${line.weight} ${line.size}px ${colors.font}`;
      return ctx.measureText(text).width;
    };
    const l = layout(table, measure);
    canvas.width = Math.ceil(l.width * SCALE);
    canvas.height = Math.ceil(l.height * SCALE);
    ctx.scale(SCALE, SCALE);
    draw(ctx, l, colors);
    return canvas;
  }

  async function saveTable(table, meta) {
    await document.fonts.ready;
    render({ ...tableData(table), title: meta.title }).toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = meta.file;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  // <button data-save-image="#table-id" data-title="..." data-file="..."> で、その表をPNGで保存する
  function install() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-save-image]");
      const table = button && document.querySelector(button.dataset.saveImage);
      if (table) saveTable(table, { title: button.dataset.title, file: button.dataset.file });
    });
  }

  root.PlanImage = { layout, draw, expand, tableData, render, saveTable, install };
})(typeof globalThis !== "undefined" ? globalThis : this);
