(function () {
  var dataEl = document.getElementById('posts-data');
  var filterBar = document.getElementById('tag-filter-bar');
  var listEl = document.getElementById('post-list');
  if (!dataEl || !filterBar || !listEl) return;

  var posts = [];
  try {
    posts = JSON.parse(dataEl.textContent);
  } catch (e) {
    posts = [];
  }

  var activeTag = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function uniqueTags() {
    var seen = {};
    var tags = [];
    posts.forEach(function (post) {
      (post.tags || []).forEach(function (tag) {
        if (!seen[tag]) {
          seen[tag] = true;
          tags.push(tag);
        }
      });
    });
    return tags.sort();
  }

  function renderFilterBar() {
    var tags = uniqueTags();
    if (tags.length === 0) {
      filterBar.innerHTML = '';
      return;
    }
    var buttons = ['<button type="button" class="tag-filter-btn" data-tag="" aria-pressed="' +
      (activeTag === null) + '">전체</button>'];
    tags.forEach(function (tag) {
      buttons.push(
        '<button type="button" class="tag-filter-btn" data-tag="' + escapeHtml(tag) + '" aria-pressed="' +
          (activeTag === tag) + '">' + escapeHtml(tag) + '</button>'
      );
    });
    filterBar.innerHTML = buttons.join('');
  }

  function renderList() {
    var filtered = activeTag
      ? posts.filter(function (post) {
          return (post.tags || []).indexOf(activeTag) !== -1;
        })
      : posts;

    if (filtered.length === 0) {
      listEl.innerHTML = '<li class="empty-state">해당 태그의 글이 없습니다.</li>';
      return;
    }

    listEl.innerHTML = filtered
      .map(function (post) {
        var tagItems = (post.tags || [])
          .map(function (tag) {
            return '<li><span class="tag-pill">' + escapeHtml(tag) + '</span></li>';
          })
          .join('');
        return (
          '<li class="post-card">' +
          '<h2 class="post-card-title"><a href="posts/' + encodeURIComponent(post.slug) + '.html">' +
          escapeHtml(post.title) + '</a></h2>' +
          '<p class="post-date">' + escapeHtml(post.date) + '</p>' +
          (tagItems ? '<ul class="tag-list">' + tagItems + '</ul>' : '') +
          '<p class="post-card-excerpt">' + escapeHtml(post.excerpt || '') + '</p>' +
          '</li>'
        );
      })
      .join('');
  }

  filterBar.addEventListener('click', function (event) {
    var btn = event.target.closest('.tag-filter-btn');
    if (!btn) return;
    var tag = btn.getAttribute('data-tag');
    activeTag = tag === '' ? null : tag;
    renderFilterBar();
    renderList();
  });

  renderFilterBar();
  renderList();
})();
