// Community (Phase 3, task 15): the public lists, one post with its answers, writing, "My posts",
// Bangla, and the admin review page and alumni badges.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { admin, communityAnswer, communityPost, renderApp, student } from "../test/app";

const post = (fake, method, path) => fake.calls.find((c) => c.method === method && c.path === path);

describe("Community pages", () => {
  it("visitors read approved questions, with a link in the top bar and a sign-in button to post", async () => {
    await renderApp("/community");
    expect(screen.getByRole("heading", { level: 1, name: "Stories and answers from students like you" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Community" })[0]).toHaveAttribute("href", "/community");
    // The title opens the question in place (it is not a link away from the list).
    expect(screen.getByRole("button", { name: communityPost.title })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("1 answer")).toBeInTheDocument();
    expect(screen.getByText("Amina R.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in to ask or share/ })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("tab", { name: "My posts" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Country" })).toHaveValue("");
  });

  it("one question: its answers with the alumni badge; visitors are asked to sign in to answer", async () => {
    await renderApp("/community/cp1");
    expect(screen.getByRole("heading", { level: 1, name: communityPost.title })).toBeInTheDocument();
    // The tab title is set just after the page renders; a slow computer can check too early.
    await waitFor(() => expect(document.title).toMatch(/^How long did the German visa take\?/));
    expect(screen.getByText(/How many weeks did the student visa take/)).toBeInTheDocument();
    const answers = screen.getByRole("region", { name: /^Answers/ });
    expect(within(answers).getByText(communityAnswer.body)).toBeInTheDocument();
    expect(within(answers).getByText("Karim H.")).toBeInTheDocument();
    expect(within(answers).getByText(/Alumni · studied in Germany/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in to answer this question" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("an anonymous author is shown as a member, without a name or badge", async () => {
    await renderApp("/community/cp1", null, {
      routes: { "GET /community/cp1": { body: { post: { ...communityPost, author: { name: null, alumniOf: "" } }, answers: [] } } },
    });
    expect(screen.getByText("A GLOBENTRA member")).toBeInTheDocument();
    expect(screen.getByText("No answers yet")).toBeInTheDocument();
  });

  it("a member answers; the answer waits for review", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community/cp1", student, {
      routes: { "POST /community/cp1/answers": { status: 201, body: { answer: { _id: "ca2" } } } },
    });
    await user.type(screen.getByRole("textbox", { name: "Your answer" }), "Mine took six weeks.");
    await user.click(screen.getByRole("checkbox", { name: /Post anonymously/ }));
    await user.click(screen.getByRole("button", { name: "Post answer" }));
    expect(await screen.findByText(/will appear once our team has checked it/)).toBeInTheDocument();
    expect(post(fake, "POST", "/community/cp1/answers").body).toEqual({ body: "Mine took six weeks.", anonymous: true });
    expect(screen.getByRole("textbox", { name: "Your answer" })).toHaveValue("");
  });

  it("a member shares a story: programme included, then told it will be checked", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community/new?kind=story", student, {
      routes: { "POST /community": { status: 201, body: { post: { _id: "cp3" } } } },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Share your success story" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Title" }), "From Rajshahi to a DAAD scholarship");
    await user.type(screen.getByRole("textbox", { name: "Your story" }), "I applied three times before I got it. Here is what changed.");
    await user.type(screen.getByRole("textbox", { name: "Country (optional)" }), "Germany");
    await user.type(screen.getByRole("textbox", { name: "Scholarship or programme (optional)" }), "DAAD EPOS");
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByText(/Your post will appear once our team has checked it/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My posts" })).toHaveAttribute("href", "/community?tab=mine");
    expect(post(fake, "POST", "/community").body).toEqual({
      kind: "story", title: "From Rajshahi to a DAAD scholarship", body: "I applied three times before I got it. Here is what changed.",
      country: "Germany", programme: "DAAD EPOS", anonymous: false,
    });
  });

  it("a question has no programme field, and a refused post shows the server's reason", async () => {
    const user = userEvent.setup();
    await renderApp("/community/new?kind=question", student, {
      routes: { "POST /community": { status: 429, body: { message: "You have posted a lot in the last hour. Please try again later." } } },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Ask the community" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /programme/ })).not.toBeInTheDocument();
    // Pasted rather than typed key by key: the same input, but quick even on a busy machine.
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.paste("How long did the German visa take?");
    await user.click(screen.getByRole("textbox", { name: "Your question" }));
    await user.paste("How many weeks did the student visa take for you?");
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You have posted a lot in the last hour");
  });

  it("a member with a confirmed email is taken straight to the published post", async () => {
    const user = userEvent.setup();
    await renderApp("/community/new?kind=question", student, {
      routes: { "POST /community": { status: 201, body: { post: { _id: "cp1" }, published: true } } },
    });
    await user.type(screen.getByRole("textbox", { name: "Title" }), "How long did the German visa take?");
    await user.type(screen.getByRole("textbox", { name: "Your question" }), "How many weeks did the student visa take for you?");
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("heading", { level: 1, name: communityPost.title })).toBeInTheDocument();
  });

  it("members reply to an answer, mark it helpful and report it", async () => {
    const user = userEvent.setup();
    let replied = false;
    const reply = { _id: "ca5", body: "Thanks, that helps!", parent: "ca1", author: { name: "Rafi A.", alumniOf: "" }, publishedAt: communityAnswer.publishedAt, mine: true };
    const fake = await renderApp("/community/cp1", student, {
      routes: {
        "GET /community/cp1": () => ({ body: { post: communityPost, answers: replied ? [communityAnswer, reply] : [communityAnswer] } }),
        "POST /community/cp1/answers": () => { replied = true; return { status: 201, body: { answer: reply, published: true } }; },
        "POST /community/answers/ca1/helpful": { body: { helpfulCount: 3, helpedByMe: true } },
        "POST /community/answers/ca1/report": { body: { message: "Thank you." } },
      },
    });
    const answers = await screen.findByRole("region", { name: /^Answers/ });
    await user.click(within(answers).getByRole("button", { name: "Reply" }));
    await user.type(within(answers).getByRole("textbox", { name: "Your reply to Karim H." }), "Thanks, that helps!");
    await user.click(within(answers).getByRole("button", { name: "Post reply" }));
    await waitFor(() => expect(post(fake, "POST", "/community/cp1/answers")?.body).toEqual({ body: "Thanks, that helps!", parent: "ca1" }));
    // The reply shows under the answer, in its thread.
    const thread = await screen.findByRole("list", { name: "Replies to Karim H." });
    expect(within(thread).getByText("Thanks, that helps!")).toBeInTheDocument();

    const helpful = within(answers).getAllByRole("button", { name: "Helpful" })[0];
    await user.click(helpful);
    expect(await within(answers).findByRole("button", { name: "Helpful · 3" })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(answers).getAllByRole("button", { name: "Report" })[0]);
    const dialog = screen.getByRole("dialog", { name: "Report this?" });
    await user.click(within(dialog).getByRole("radio", { name: "Spam or advertising" }));
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    await waitFor(() => expect(post(fake, "POST", "/community/answers/ca1/report")?.body).toEqual({ reason: "spam", note: "" }));
    expect(await screen.findByText("Thank you for telling us. Our team will check it.")).toBeInTheDocument();
  });

  it("tapping a question opens it in place with its answers, and tapping again closes it", async () => {
    const user = userEvent.setup();
    await renderApp("/community");
    const title = screen.getByRole("button", { name: communityPost.title });
    await user.click(title);
    expect(title).toHaveAttribute("aria-expanded", "true");
    const answers = await screen.findByRole("region", { name: /^Answers/ });
    expect(within(answers).getByText(communityAnswer.body)).toBeInTheDocument();
    expect(screen.getByText(/How many weeks did the student visa take/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open full page" })).toHaveAttribute("href", "/community/cp1");
    expect(screen.getByRole("link", { name: "Sign in to answer this question" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: /^Answers/ })).not.toBeInTheDocument();
  });

  it("tapping anywhere on the post opens it; Helpful on a closed card does not", async () => {
    const user = userEvent.setup();
    await renderApp("/community", student, {
      routes: { "POST /community/posts/cp1/helpful": { body: { helpfulCount: 1, helpedByMe: true } } },
    });
    const title = screen.getByRole("button", { name: communityPost.title });
    await user.click(screen.getByRole("button", { name: "Helpful" }));
    expect(await screen.findByRole("button", { name: "Helpful · 1" })).toHaveAttribute("aria-pressed", "true");
    expect(title).toHaveAttribute("aria-expanded", "false");
    // The short text ends with "Read the full question"; tapping the text opens the post.
    await user.click(screen.getByText(/I got my admission letter\./));
    expect(title).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText(communityAnswer.body)).toBeInTheDocument();
  });

  it("Answer on a card opens it with the answer box ready, and the answer appears in place", async () => {
    const user = userEvent.setup();
    let answered = false;
    const mine = { _id: "ca9", body: "Six weeks for me.", author: { name: "Rafi A.", alumniOf: "" }, publishedAt: communityAnswer.publishedAt, mine: true };
    const fake = await renderApp("/community", student, {
      routes: {
        "GET /community/cp1": () => ({ body: { post: communityPost, answers: answered ? [communityAnswer, mine] : [communityAnswer] } }),
        "POST /community/cp1/answers": () => { answered = true; return { status: 201, body: { answer: mine, published: true } }; },
      },
    });
    await user.click(screen.getByRole("button", { name: "Answer" }));
    const box = await screen.findByRole("textbox", { name: "Your answer" });
    await user.type(box, "Six weeks for me.");
    await user.click(screen.getByRole("button", { name: "Post answer" }));
    await waitFor(() => expect(post(fake, "POST", "/community/cp1/answers")?.body).toEqual({ body: "Six weeks for me.", anonymous: false }));
    expect(await screen.findByText("Six weeks for me.")).toBeInTheDocument();
    // Back to the one-line "Write an answer…" button once it is posted.
    expect(screen.getByRole("button", { name: "Write an answer…" })).toBeInTheDocument();
  });

  it("Unanswered shows only questions without an answer", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community");
    expect(screen.getByRole("button", { name: "All questions" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Unanswered" }));
    await waitFor(() => expect(fake.calls.some((c) => c.path === "/community" && c.url.includes("show=unanswered"))).toBe(true));
    expect(screen.getByRole("button", { name: "Unanswered" })).toHaveAttribute("aria-pressed", "true");
  });

  it("a member asks from the top of the list; a published question opens at once", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community", student, {
      routes: { "POST /community": { status: 201, body: { post: { _id: "cp1" }, published: true } } },
    });
    await user.click(screen.getByRole("button", { name: /Ask a question about studying/ }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "How long did the German visa take?");
    await user.type(screen.getByRole("textbox", { name: "Your question" }), "How many weeks did the student visa take for you?");
    await user.click(screen.getByRole("button", { name: "Publish" }));
    // Longer waits than usual: this test can run slowly when the whole suite runs in parallel.
    await waitFor(() => expect(post(fake, "POST", "/community")?.body.kind).toBe("question"), { timeout: 15000 });
    expect(await screen.findByRole("button", { name: communityPost.title }, { timeout: 15000 })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("textbox", { name: "Title" })).not.toBeInTheDocument();
  }, 30000);

  it("replies stay folded until tapped, and answers can be sorted", async () => {
    const user = userEvent.setup();
    const older = { ...communityAnswer, _id: "ca3", body: "Eight weeks in Dhaka.", helpfulCount: 0, publishedAt: "2026-01-01T00:00:00.000Z" };
    const reply = { _id: "ca4", body: "Same for me.", parent: "ca1", author: { name: "Nadia S.", alumniOf: "" }, publishedAt: communityAnswer.publishedAt };
    await renderApp("/community/cp1", student, {
      routes: { "GET /community/cp1": { body: { post: communityPost, answers: [older, { ...communityAnswer, helpfulCount: 4 }, reply] } } },
    });
    const answers = await screen.findByRole("region", { name: /^Answers/ });
    expect(within(answers).queryByText("Same for me.")).not.toBeInTheDocument();
    await user.click(within(answers).getByRole("button", { name: "View 1 reply" }));
    expect(within(answers).getByRole("list", { name: "Replies to Karim H." })).toHaveTextContent("Same for me.");
    // Most helpful first by default; Oldest puts the January answer first.
    const firstAnswer = () => within(answers).getAllByRole("listitem")[0];
    expect(firstAnswer()).toHaveTextContent(communityAnswer.body);
    await user.click(within(answers).getByRole("button", { name: "Oldest" }));
    expect(firstAnswer()).toHaveTextContent("Eight weeks in Dhaka.");
    // Replying to a reply starts with the name, and joins the same thread.
    await user.click(within(within(answers).getByRole("list", { name: "Replies to Karim H." })).getByRole("button", { name: "Reply" }));
    expect(within(answers).getByRole("textbox", { name: "Your reply to Nadia S." })).toHaveValue("@Nadia S. ");
  });

  it("search sends the words to the server", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community", null);
    await user.type(screen.getByRole("searchbox", { name: "Search the community" }), "visa");
    await user.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(fake.calls.some((c) => c.url.includes("q=visa"))).toBe(true));
  });

  it("My posts: the review status and the reason; deleting asks first", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/community?tab=mine", student, {
      routes: { "DELETE /community/mine/posts/cp2": { body: { message: "Post deleted" } } },
    });
    expect(screen.getByRole("tab", { name: "My posts" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Not published")).toBeInTheDocument();
    expect(screen.getByText("Reason: Please remove your phone number.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /From Rajshahi to a DAAD scholarship/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(post(fake, "DELETE", "/community/mine/posts/cp2")).toBeTruthy());
    expect(await screen.findByText("You haven't posted anything yet.")).toBeInTheDocument();
  });

  it("in Bangla", async () => {
    await renderApp("/community/cp1", null, { lang: "bn" });
    expect(screen.getByText(/প্রাক্তন শিক্ষার্থী · /)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /কমিউনিটি/ }).length).toBeGreaterThan(0);
  });
});

describe("Admin -> Community", () => {
  it("shows who wrote each item (even anonymous ones), publishes, and rejects with a reason", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/community", admin, {
      routes: {
        "PATCH /admin/community/posts/cp1": { body: { post: {} } },
        "PATCH /admin/community/answers/ca1": { body: { answer: {} } },
      },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Community" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Waiting for review\s*\(2\)/ })).toHaveAttribute("aria-pressed", "true");
    const posts = screen.getByRole("region", { name: /Questions and stories/ });
    expect(within(posts).getByText("Amina Rahman")).toBeInTheDocument();
    expect(within(posts).getByText("amina@test.local")).toBeInTheDocument();
    expect(within(posts).getByText("Shown as anonymous")).toBeInTheDocument();
    const answers = screen.getByRole("region", { name: /Answers/ });
    expect(within(answers).getByText(/Alumni · Germany/)).toBeInTheDocument();

    await user.click(within(posts).getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(post(fake, "PATCH", "/admin/community/posts/cp1")?.body).toEqual({ status: "published" }));

    await user.click(within(answers).getByRole("button", { name: "Reject" }));
    await user.type(within(answers).getByRole("textbox", { name: /Reason/ }), "Please keep it about the visa.");
    await user.click(within(answers).getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(post(fake, "PATCH", "/admin/community/answers/ca1")?.body).toEqual({ status: "rejected", reason: "Please keep it about the visa." }));
  });

  it("Users: an admin gives a member the alumni badge", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/users", admin, {
      routes: { "PATCH /admin/users/u1/alumni": ({ body }) => ({ body: { user: { _id: "u1", fullName: "Amina Rahman", alumniOf: body.alumniOf } } }) },
    });
    await user.click(screen.getAllByRole("button", { name: "Give Amina Rahman an alumni badge" })[0]);
    const dialog = screen.getByRole("dialog", { name: "Alumni badge" });
    await user.type(within(dialog).getByRole("textbox", { name: "Country they studied in" }), "Japan");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Amina Rahman now has the alumni badge (Japan).")).toBeInTheDocument();
    expect(post(fake, "PATCH", "/admin/users/u1/alumni").body).toEqual({ alumniOf: "Japan" });
    expect(screen.getAllByRole("button", { name: /Alumni badge of Amina Rahman: Japan/ }).length).toBeGreaterThan(0);
  });
});
