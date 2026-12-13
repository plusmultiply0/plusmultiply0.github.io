(function () {
    const filters = document.querySelector('.topic-filters');
    const buttons = Array.from(filters.querySelectorAll('button'));
    const groups = document.querySelectorAll('.post-index-year');
    const counter = document.querySelector('.index-count');
    const summary = counter.textContent.trim();

    let active;
    function filterPosts() {
        const selected = buttons.find(button => button.dataset.filter === location.hash.slice(1)) || buttons[0];
        if (active === selected) return;
        active = selected;
        const topic = selected.dataset.filter;
        let count = 0;
        buttons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
        groups.forEach(group => {
            let visible = 0;
            group.querySelectorAll('.post-index-row').forEach(row => {
                row.hidden = topic !== 'all' && !row.dataset.topics.split(' ').includes(topic);
                if (!row.hidden) visible++;
            });
            group.hidden = !visible;
            count += visible;
        });
        counter.textContent = topic === 'all' ? summary : selected.textContent + ' · ' + count + ' 篇';
    }

    buttons.forEach(button => button.addEventListener('click', function () {
        location.hash = button.dataset.filter;
        filterPosts();
    }));
    window.addEventListener('hashchange', filterPosts);
    filterPosts();
    filters.hidden = false;
})();
