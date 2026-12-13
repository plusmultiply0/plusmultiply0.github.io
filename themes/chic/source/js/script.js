// Preserve Chic's saved "theme" preference across the new and legacy pages.
(function () {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    let choice;

    try {
        choice = localStorage.getItem('theme');
    } catch (_) { /* Storage is optional, e.g. in a restricted browser. */ }

    document.addEventListener('DOMContentLoaded', function () {
        const button = document.getElementById('theme-toggle');

        function render() {
            const dark = choice === 'dark' || (choice !== 'light' && system.matches);
            document.body.classList.toggle('dark-theme', dark);
            const label = dark ? '切换到浅色模式' : '切换到深色模式';
            button.setAttribute('aria-label', label);
            button.title = label;
        }

        render();
        button.hidden = false;
        button.addEventListener('click', function () {
            choice = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
            try {
                localStorage.setItem('theme', choice);
            } catch (_) { /* Still switch the current page. */ }
            render();
        });
        if (system.addEventListener) system.addEventListener('change', render);
    });
})();
