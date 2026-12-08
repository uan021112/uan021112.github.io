document.querySelectorAll("[data-copy-citation]").forEach((button) => {
  const section = button.closest(".citation-section");
  const citation = section.querySelector("pre code");
  const status = section.querySelector(".citation-copy-status");
  let resetTimer;

  button.hidden = false;
  button.addEventListener("click", async () => {
    clearTimeout(resetTimer);
    button.disabled = true;
    button.textContent = "Copy BibTeX";
    status.textContent = "";
    status.classList.add("sr-only");

    try {
      await navigator.clipboard.writeText(citation.textContent.trim());
      button.textContent = "Copied!";
      status.textContent = "BibTeX copied to clipboard.";
      resetTimer = setTimeout(() => {
        button.textContent = "Copy BibTeX";
      }, 2000);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(citation);
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.classList.remove("sr-only");
      status.textContent = "Could not copy automatically. The BibTeX is selected; copy it manually.";
    } finally {
      button.disabled = false;
    }
  });
});
