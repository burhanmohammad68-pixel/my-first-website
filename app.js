
/* Quill & Shelf Library */
(() => {
  "use strict";

  const KEY = "quill-shelf-v2";
  const LOAN_DAYS = 14;
  const FINE_PER_DAY = 10;
  const LOAN_LIMIT = 3;

  const iso = d => [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");

  const today = () => iso(new Date());

  const addDays = (s, n) => {
    const [y, m, d] = s.split("-").map(Number);
    return iso(new Date(y, m - 1, d + n));
  };

  const daysBetween = (a, b) =>
    Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

  const nice = s => s
    ? new Date(s + "T00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      })
    : "";

  function seed() {
    const books = [
      ["Pride and Prejudice", "Jane Austen", "Fiction", "823.7", 4],
      ["A Brief History of Time", "Stephen Hawking", "Science", "523.1", 2],
      ["Clean Code", "Robert C. Martin", "Computing", "005.1", 3],
      ["The Odyssey", "Homer", "Poetry", "883.01", 2],
      ["Sapiens", "Yuval Noah Harari", "History", "909", 3],
      ["Frankenstein", "Mary Shelley", "Fiction", "823.7", 1],
      ["Introduction to Algorithms", "Cormen et al.", "Computing", "005.1", 2],
      ["The Origin of Species", "Charles Darwin", "Science", "576.8", 1],
      ["Emma", "Jane Austen", "Fiction", "823.7", 2],
      ["The Histories", "Herodotus", "History", "930", 1]
    ].map(([title, author, category, call, copies], i) => ({
      id: "B" + (101 + i),
      title,
      author,
      category,
      call,
      copies
    }));

    const members = [
      ["Ayesha Khan", "ayesha@example.com", "Student"],
      ["Bilal Ahmed", "bilal@example.com", "Student"],
      ["Sara Malik", "sara@example.com", "Faculty"],
      ["Hamza Raza", "hamza@example.com", "Student"],
      ["Noor Fatima", "noor@example.com", "Faculty"]
    ].map(([name, email, type], i) => ({
      id: "M" + (201 + i),
      name,
      email,
      type,
      active: i !== 3
    }));

    const t = today();

    const loan = (n, b, m, ago, back) => ({
      id: "L" + (301 + n),
      bookId: books[b].id,
      memberId: members[m].id,
      title: books[b].title,
      member: members[m].name,
      issued: addDays(t, -ago),
      due: addDays(t, LOAN_DAYS - ago),
      returned: back === undefined ? null : addDays(t, -back),
      fine: 0
    });

    return {
      books,
      members,
      loans: [
        loan(0, 0, 0, 20),
        loan(1, 2, 1, 6),
        loan(2, 5, 2, 17),
        loan(3, 4, 4, 2),
        loan(4, 3, 0, 30, 18)
      ]
    };
  }

  let db;

  try {
    db = JSON.parse(localStorage.getItem(KEY));
  } catch (e) {
    db = null;
  }

  if (!db || !db.books || !db.members || !db.loans) {
    db = seed();
  }

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {}
  };

  save();

  const $ = s => document.querySelector(s);

  const esc = v => String(v).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

  const nextId = (list, p, start) =>
    p + (list.reduce((m, x) =>
      Math.max(m, +x.id.slice(1)), start) + 1);

  const openLoans = () => db.loans.filter(l => !l.returned);

  const available = b =>
    b.copies - openLoans().filter(l => l.bookId === b.id).length;

  const held = m =>
    openLoans().filter(l => l.memberId === m.id).length;

  const lateDays = l =>
    Math.max(0, daysBetween(l.due, l.returned || today()));

  const pill = (good, text) =>
    `<span class="pill ${good ? "ok" : "bad"}">${text}</span>`;

  const emptyRow = (cols, text) =>
    `<tr><td class="empty" colspan="${cols}">${text}</td></tr>`;

  let toastTimer;

  function toast(text, bad) {
    const el = $("#toast");
    el.textContent = text;
    el.className = "toast" + (bad ? " bad" : "");
    el.hidden = false;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  function ask(message, onYes) {
    const d = $("#confirm");

    $("#confirm-text").textContent = message;

    $("#confirm-yes").onclick = () => {
      d.close();
      onYes();
    };

    $("#confirm-no").onclick = () => d.close();

    d.showModal();
  }

  /* Dashboard */

  function dashboard() {
    const out = openLoans();
    const late = out.filter(l => lateDays(l) > 0);

    $("#s-titles").textContent = db.books.length;
    $("#s-copies").textContent =
      db.books.reduce((n, b) => n + b.copies, 0);

    $("#s-members").textContent = db.members.length;
    $("#s-loans").textContent = out.length;
    $("#s-late").textContent = late.length;

    $("#bars").innerHTML = [...new Set(db.books.map(b => b.category))]
      .sort()
      .map(c => {
        const group = db.books.filter(b => b.category === c);

        const total = group.reduce((n, b) => n + b.copies, 0);
        const free = group.reduce((n, b) => n + available(b), 0);

        return `
          <div class="bar-row">
            <p>${esc(c)}<span>${free} of ${total} on the shelf</span></p>
            <div class="meter">
              <i style="width:${free / total * 100}%"></i>
            </div>
          </div>
        `;
      }).join("") || '<p class="empty">No books yet.</p>';

    const item = (l, right) => `
      <li>
        <div>
          <b>${esc(l.title)}</b>
          <small>${esc(l.member)}, due ${nice(l.due)}</small>
        </div>
        ${right}
      </li>
    `;

    $("#late-list").innerHTML =
      late.map(l => item(l, pill(false, lateDays(l) + " days late")))
      .join("") || "<li>No overdue books.</li>";

    $("#recent-list").innerHTML =
      [...db.loans]
        .sort((a, b) => b.issued.localeCompare(a.issued))
        .slice(0, 4)
        .map(l => item(
          l,
          l.returned
            ? pill(true, "Returned")
            : pill(!lateDays(l), lateDays(l) ? "Overdue" : "On loan")
        ))
        .join("") || "<li>No loans yet.</li>";
  }

  /* Add / Edit dialog shared by members */

  function editor({ list, prefix, start, fields, check, render, noun }) {
    const dialog = $("#editor");
    const form = $("#editor-form");

    let editing = null;

    const open = record => {
      editing = record || null;

      form.reset();
      $("#form-error").textContent = "";

      $("#editor-title").textContent =
        (record ? "Edit " : "Add ") + noun;

      if (record) {
        fields.forEach(f => {
          form.elements[f].value = String(record[f]);
        });
      }

      dialog.showModal();
    };

    $("#add").onclick = () => open();
    $("#cancel").onclick = () => dialog.close();

    form.onsubmit = e => {
      e.preventDefault();

      const data = Object.fromEntries(
        fields.map(f => [
          f,
          form.elements[f].value.trim()
        ])
      );

      const problem = fields.some(f => !data[f])
        ? "Please fill in every field."
        : check(data, editing);

      if (problem) {
        $("#form-error").textContent = problem;
        return;
      }

      if (editing) {
        Object.assign(editing, data);
      } else {
        list.push({
          id: nextId(list, prefix, start),
          ...data
        });
      }

      save();
      render();
      dialog.close();

      toast(`${noun[0].toUpperCase() + noun.slice(1)} saved.`);
    };

    return open;
  }

  /* Books - Public read-only catalogue */

  function books() {
    let category = "";

    const coverClass = text =>
      "c" + [...text].reduce((n, ch) =>
        n + ch.charCodeAt(0), 0) % 6;

    function render() {
      const cats = [...new Set(
        db.books.map(b => b.category)
      )].sort();

      if (!cats.includes(category)) {
        category = "";
      }

      $("#chips").innerHTML = ["", ...cats]
        .map(c => `
          <button
            type="button"
            class="chip"
            data-cat="${esc(c)}"
            aria-pressed="${c === category}"
          >
            ${c ? esc(c) : "All"}
          </button>
        `).join("");

      const q = $("#search").value.toLowerCase();

      const shown = db.books.filter(b =>
        (!category || b.category === category) &&
        `${b.title} ${b.author} ${b.call}`
          .toLowerCase()
          .includes(q)
      );

      $("#rows").innerHTML = shown.map(b => `
        <article class="box book">
          <div class="cover ${coverClass(b.title)}" aria-hidden="true">
            ${esc(b.title)}
          </div>

          <div class="book-info">
            <span class="tag">
              ${esc(b.category)}, ${esc(b.call)}
            </span>

            <h3>${esc(b.title)}</h3>
            <p>${esc(b.author)}</p>

            <div class="meter">
              <i style="width:${available(b) / b.copies * 100}%"></i>
            </div>

            ${pill(
              available(b) > 0,
              `${available(b)} of ${b.copies} available`
            )}
          </div>
        </article>
      `).join("") ||
        '<p class="box empty">No books match your search.</p>';
    }

    $("#search").oninput = render;

    $("#chips").onclick = e => {
      if (e.target.dataset.cat === undefined) return;

      category = e.target.dataset.cat;
      render();
    };

    render();
  }

  /* Members */

  function members() {
    function render() {
      const q = $("#search").value.toLowerCase();
      const status = $("#filter").value;

      const shown = db.members.filter(m =>
        (!status || String(m.active) === status) &&
        `${m.name} ${m.email} ${m.id}`.toLowerCase().includes(q)
      );

      $("#rows").innerHTML = shown.map(m => `
        <article class="box member">
          <div class="member-top">
            <span>Library card</span>
            <span class="num">${m.id}</span>
          </div>

          <div class="member-body">
            <div class="person">
              <span class="avatar" aria-hidden="true">
                ${esc(m.name.split(/\s+/)
                  .map(w => w[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase())}
              </span>

              <div>
                <h3>${esc(m.name)}</h3>
                <p>${esc(m.email)}</p>
              </div>
            </div>

            <div class="meta">
              <span>${esc(m.type)}</span>
              ${pill(m.active, m.active ? "Active" : "Inactive")}
            </div>

            <div class="meta">
              <span>Books held: ${held(m)} of ${LOAN_LIMIT}</span>
              <span class="slots" aria-hidden="true">
                ${Array.from({ length: LOAN_LIMIT }, (_, i) =>
                  `<i class="${i < held(m) ? "full" : ""}"></i>`
                ).join("")}
              </span>
            </div>

            <div class="barcode" aria-hidden="true"></div>

            <div class="card-actions">
              <button type="button" class="link" data-edit="${m.id}">Edit</button>
              <button type="button" class="link danger" data-del="${m.id}">Delete</button>
            </div>
          </div>
        </article>
      `).join("") ||
        '<p class="box empty">No members match your search.</p>';
    }

    const open = editor({
      list: db.members,
      prefix: "M",
      start: 200,
      noun: "member",
      render,
      fields: ["name", "email", "type", "active"],

      check: (d, old) => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
          return "Enter an email like name@example.com.";
        }

        if (db.members.some(m =>
          m !== old &&
          m.email.toLowerCase() === d.email.toLowerCase()
        )) {
          return "Another member already uses this email.";
        }

        d.active = d.active === "true";
      }
    });

    $("#search").oninput = render;
    $("#filter").onchange = render;

    $("#rows").onclick = e => {
      const { edit, del } = e.target.dataset;

      const m = db.members.find(x => x.id === (edit || del));
      if (!m) return;

      if (edit) return open(m);

      if (held(m)) {
        return toast("This member still has books on loan.", true);
      }

      ask(`Remove ${m.name} from the members list?`, () => {
        db.members.splice(db.members.indexOf(m), 1);
        save();
        render();
        toast("Member removed.");
      });
    };

    render();
  }

  /* Issue and Return */

  function issue() {
    const member = $("#member");
    const book = $("#book");
    const date = $("#date");

    date.value = date.max = today();

    function slip() {
      const b = db.books.find(x => x.id === book.value);
      const m = db.members.find(x => x.id === member.value);

      $("#slip-book").textContent = b ? b.title : "Choose a book";
      $("#slip-member").textContent = m ? m.name : "Choose a member";
      $("#slip-issued").textContent = nice(date.value) || "Choose a date";

      $("#slip-due").textContent = date.value
        ? "Due " + nice(addDays(date.value, LOAN_DAYS))
        : "Due date";
    }

    function render() {
      member.innerHTML =
        '<option value="">Select a member</option>' +
        db.members.filter(m => m.active)
          .map(m => `
            <option value="${m.id}">
              ${esc(m.name)} (${m.id})
            </option>
          `).join("");

      book.innerHTML =
        '<option value="">Select a book</option>' +
        db.books.filter(b => available(b) > 0)
          .map(b => `
            <option value="${b.id}">
              ${esc(b.title)} (${available(b)} left)
            </option>
          `).join("");

      $("#rows").innerHTML =
        openLoans()
          .sort((a, b) => a.due.localeCompare(b.due))
          .map(l => `
            <tr>
              <td data-label="Book">
                <span>
                  <b>${esc(l.title)}</b>
                  <small>${esc(l.member)}</small>
                </span>
              </td>

              <td data-label="Issued" class="num">${nice(l.issued)}</td>
              <td data-label="Due" class="num">${nice(l.due)}</td>

              <td data-label="Status">
                ${pill(!lateDays(l),
                  lateDays(l) ? lateDays(l) + " days late" : "On time")}
              </td>

              <td data-label="Fine" class="num">
                Rs ${lateDays(l) * FINE_PER_DAY}
              </td>

              <td>
                <span class="row-actions">
                  <button class="link" data-return="${l.id}">Return</button>
                </span>
              </td>
            </tr>
          `).join("") || emptyRow(6, "No books are on loan.");

      $("#history").innerHTML =
        db.loans.filter(l => l.returned)
          .sort((a, b) => b.returned.localeCompare(a.returned))
          .map(l => `
            <li>
              <div>
                <b>${esc(l.title)}</b>
                <small>${esc(l.member)}, returned ${nice(l.returned)}</small>
              </div>
              <span class="num">Fine Rs ${l.fine}</span>
            </li>
          `).join("") || "<li>No returns yet.</li>";

      slip();
    }

    $("#issue-form").onchange = slip;

    $("#issue-form").onsubmit = e => {
      e.preventDefault();

      const m = db.members.find(x => x.id === member.value);
      const b = db.books.find(x => x.id === book.value);

      let problem = "";

      if (!m || !b || !date.value) {
        problem = "Select a member, a book and an issue date.";
      } else if (date.value > today()) {
        problem = "The issue date cannot be in the future.";
      } else if (held(m) >= LOAN_LIMIT) {
        problem = `${m.name} already has ${LOAN_LIMIT} books.`;
      } else if (openLoans().some(l =>
        l.memberId === m.id && l.bookId === b.id
      )) {
        problem = `${m.name} already has this book.`;
      }

      $("#form-error").textContent = problem;

      if (problem) return;

      db.loans.push({
        id: nextId(db.loans, "L", 300),
        bookId: b.id,
        memberId: m.id,
        title: b.title,
        member: m.name,
        issued: date.value,
        due: addDays(date.value, LOAN_DAYS),
        returned: null,
        fine: 0
      });

      save();
      render();
      toast(`Issued "${b.title}" to ${m.name}.`);
    };

    $("#rows").onclick = e => {
      const l = db.loans.find(x =>
        x.id === e.target.dataset.return
      );

      if (!l) return;

      const fine = lateDays(l) * FINE_PER_DAY;

      ask(
        `Return "${l.title}" from ${l.member}?` +
        (fine ? ` Collect a fine of Rs ${fine}.` : ""),
        () => {
          l.returned = today();
          l.fine = fine;
          save();
          render();
          toast("Book returned.");
        }
      );
    };

    render();
  }

  /* Start */

  const page = $(".shell").dataset.page;

  if (page === "books") {
    books();
  } else if (page === "dashboard") {
    dashboard();
  } else if (page === "members") {
    members();
  } else if (page === "issue") {
    issue();
  }

})();
