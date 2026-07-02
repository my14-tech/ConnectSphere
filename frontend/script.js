const API = "http://127.0.0.1:8000";
const postInteractionState = {
  likedPosts: new Set(),
  bookmarkedPosts: new Set(),
  openComments: new Set(),
  lastPosts: []
};

function getToken() {
  return localStorage.getItem("token");
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: "Bearer " + getToken()
  };
}

function getEl(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Request failed");
  }
  return data;
}

async function signup() {
  const usernameEl = getEl("username");
  const emailEl = getEl("email");
  const passwordEl = getEl("password");

  if (!usernameEl || !emailEl || !passwordEl) return;

  try {
    const data = await requestJson(API + "/users/register", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        username: usernameEl.value.trim(),
        email: emailEl.value.trim(),
        password: passwordEl.value
      })
    });

    if (data.id) {
      alert("Account created successfully!");
      window.location.href = "login.html";
    }
  } catch (error) {
    console.error("Signup error:", error);
    alert(error.message || "Unable to create account. Please check your details and try again.");
  }
}

async function login() {
  const emailEl = getEl("loginEmail");
  const passwordEl = getEl("loginPassword");

  if (!emailEl || !passwordEl) return;

  try {
    const data = await requestJson(API + "/users/login", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        email: emailEl.value.trim(),
        password: passwordEl.value
      })
    });

    if (data.access_token) {
      localStorage.setItem("token", data.access_token);
      window.location.href = "home.html";
    }
  } catch (error) {
    console.error("Login error:", error);
    alert(error.message || "Unable to sign in. Please check your credentials and try again.");
  }
}

async function createPost() {
  const postContentEl = getEl("postContent");
  if (!postContentEl) return;

  const content = postContentEl.value.trim();
  if (!content) {
    alert("Write something before posting.");
    return;
  }

  try {
    await requestJson(API + "/posts/", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ content })
    });

    postContentEl.value = "";
    await loadFeed();
  } catch (error) {
    console.error("Create post error:", error);
    alert(error.message || "Unable to create post right now.");
  }
}

function renderPosts(container, posts) {
  if (!container) return;
  postInteractionState.lastPosts = posts;
  container.innerHTML = "";

  if (!posts.length) {
    container.innerHTML = '<div class="post"><p>No posts yet.</p></div>';
    return;
  }

  container.innerHTML = posts
    .map((post) => {
      const isLiked = postInteractionState.likedPosts.has(post.id);
      const isBookmarked = postInteractionState.bookmarkedPosts.has(post.id);
      const isCommentsOpen = postInteractionState.openComments.has(post.id);

      return `
        <article class="post">
          <div class="post-header">
            <div>
              <strong>@user_${escapeHtml(post.user_id)}</strong>
              <div class="small">${escapeHtml(new Date(post.created_at).toLocaleString())}</div>
            </div>
          </div>
          <p>${escapeHtml(post.content)}</p>
          <div class="post-actions">
            <button class="post-action-btn ${isLiked ? "active" : ""}" onclick="toggleLike(${post.id})">${isLiked ? "♥ Liked" : "♡ Like"}</button>
            <button class="post-action-btn ${isCommentsOpen ? "active" : ""}" onclick="toggleComments(${post.id})">💬 Comment</button>
            <button class="post-action-btn ${isBookmarked ? "active" : ""}" onclick="toggleBookmark(${post.id})">${isBookmarked ? "🔖 Saved" : "🔖 Save"}</button>
          </div>
          <div class="comments-panel ${isCommentsOpen ? "is-open" : ""}" id="comments-${post.id}">
            <div class="comment-list"></div>
            <div class="comment-composer">
              <input id="comment-input-${post.id}" placeholder="Write a comment..." />
              <button onclick="submitComment(${post.id})">Send</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  postInteractionState.openComments.forEach((postId) => {
    loadComments(postId);
  });
}

async function toggleLike(postId) {
  try {
    await requestJson(API + "/likes/", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ post_id: postId })
    });

    if (postInteractionState.likedPosts.has(postId)) {
      postInteractionState.likedPosts.delete(postId);
    } else {
      postInteractionState.likedPosts.add(postId);
    }

    const feedEl = getEl("feed");
    if (feedEl && postInteractionState.lastPosts.length) {
      renderPosts(feedEl, postInteractionState.lastPosts);
    }
  } catch (error) {
    console.error("Toggle like error:", error);
    alert(error.message || "Unable to update your like right now.");
  }
}

async function toggleComments(postId) {
  const panel = getEl(`comments-${postId}`);
  if (!panel) return;

  if (postInteractionState.openComments.has(postId)) {
    postInteractionState.openComments.delete(postId);
    panel.classList.remove("is-open");
    return;
  }

  postInteractionState.openComments.add(postId);
  panel.classList.add("is-open");
  await loadComments(postId);
  const feedEl = getEl("feed");
  if (feedEl && postInteractionState.lastPosts.length) {
    renderPosts(feedEl, postInteractionState.lastPosts);
  }
}

async function loadComments(postId) {
  const panel = getEl(`comments-${postId}`);
  const list = panel ? panel.querySelector(".comment-list") : null;
  if (!list) return;

  try {
    const comments = await requestJson(API + `/comments/${postId}`, {
      headers: authHeaders()
    });

    if (!comments.length) {
      list.innerHTML = '<div class="small">No comments yet.</div>';
      return;
    }

    list.innerHTML = comments
      .map(
        (comment) => `
          <div class="comment">
            <strong>@user_${escapeHtml(comment.user_id)}</strong>
            <p>${escapeHtml(comment.content)}</p>
          </div>
        `
      )
      .join("");
  } catch (error) {
    console.error("Load comments error:", error);
    list.innerHTML = '<div class="small">Unable to load comments.</div>';
  }
}

async function submitComment(postId) {
  const input = getEl(`comment-input-${postId}`);
  if (!input) return;

  const content = input.value.trim();
  if (!content) {
    alert("Write a comment before sending.");
    return;
  }

  try {
    await requestJson(API + `/comments/${postId}`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ content })
    });

    input.value = "";
    await loadComments(postId);
  } catch (error) {
    console.error("Submit comment error:", error);
    alert(error.message || "Unable to post your comment right now.");
  }
}

async function toggleBookmark(postId) {
  try {
    await requestJson(API + `/bookmarks/${postId}`, {
      method: "POST",
      headers: authHeaders()
    });

    if (postInteractionState.bookmarkedPosts.has(postId)) {
      postInteractionState.bookmarkedPosts.delete(postId);
    } else {
      postInteractionState.bookmarkedPosts.add(postId);
    }

    const feedEl = getEl("feed");
    if (feedEl && postInteractionState.lastPosts.length) {
      renderPosts(feedEl, postInteractionState.lastPosts);
    }
  } catch (error) {
    console.error("Toggle bookmark error:", error);
    alert(error.message || "Unable to update that bookmark right now.");
  }
}

async function loadFeed() {
  try {
    const data = await requestJson(API + "/posts/feed", {
      headers: authHeaders()
    });
    renderPosts(getEl("feed"), data);
  } catch (error) {
    console.error("Load feed error:", error);
    if (getEl("feed")) {
      getEl("feed").innerHTML = '<div class="post"><p>Unable to load your feed right now.</p></div>';
    }
  }
}

async function loadBookmarks() {
  try {
    const data = await requestJson(API + "/bookmarks/", {
      headers: authHeaders()
    });
    renderPosts(getEl("feed"), data);
  } catch (error) {
    console.error("Load bookmarks error:", error);
    if (getEl("feed")) {
      getEl("feed").innerHTML = '<div class="post"><p>Unable to load bookmarks right now.</p></div>';
    }
  }
}

async function loadProfile() {
  try {
    const data = await requestJson(API + "/users/me", {
      headers: authHeaders()
    });

    const fullNameEl = getEl("fullName");
    const bioEl = getEl("bio");
    const profileInfoEl = getEl("profileInfo");

    if (fullNameEl) fullNameEl.value = data.full_name || "";
    if (bioEl) bioEl.value = data.bio || "";
    if (profileInfoEl) {
      profileInfoEl.innerHTML = `
        <p><strong>${escapeHtml(data.username)}</strong></p>
        <p>${escapeHtml(data.bio || "No bio yet")}</p>
      `;
    }
  } catch (error) {
    console.error("Load profile error:", error);
  }
}

async function updateProfile() {
  const fullNameEl = getEl("fullName");
  const bioEl = getEl("bio");

  try {
    await requestJson(API + "/users/me", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({
        full_name: fullNameEl ? fullNameEl.value : "",
        bio: bioEl ? bioEl.value : ""
      })
    });
    await loadProfile();
  } catch (error) {
    console.error("Update profile error:", error);
    alert(error.message || "Unable to update your profile.");
  }
}

async function uploadProfilePicture() {
  const fileInput = getEl("profilePicture");
  const file = fileInput ? fileInput.files[0] : null;
  if (!file) {
    alert("Please choose an image first.");
    return;
  }

  const formData = new FormData();
  formData.append("file", file);

  try {
    await fetch(API + "/users/me/profile-picture", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + getToken()
      },
      body: formData
    });
    await loadProfile();
  } catch (error) {
    console.error("Upload profile picture error:", error);
    alert(error.message || "Unable to upload the photo right now.");
  }
}

async function searchUsers() {
  const searchInputEl = getEl("searchInput");
  const searchResultsEl = getEl("searchResults");
  if (!searchInputEl || !searchResultsEl) return;

  try {
    const data = await requestJson(API + "/users/search?query=" + encodeURIComponent(searchInputEl.value), {
      headers: authHeaders()
    });

    searchResultsEl.innerHTML = "";
    if (!data.length) {
      searchResultsEl.innerHTML = '<div class="post"><p>No users found.</p></div>';
      return;
    }

    data.forEach((user) => {
      searchResultsEl.innerHTML += `
        <div class="post">
          <strong>${escapeHtml(user.username)}</strong>
          <div class="small">${escapeHtml(user.bio || "New on ConnectSphere")}</div>
          <button onclick="followUser(${user.id})">Follow</button>
        </div>
      `;
    });
  } catch (error) {
    console.error("Search users error:", error);
  }
}

async function followUser(userId) {
  try {
    await requestJson(API + "/follow/" + userId, {
      method: "POST",
      headers: authHeaders()
    });
    await searchUsers();
  } catch (error) {
    console.error("Follow user error:", error);
    alert(error.message || "Unable to update that connection right now.");
  }
}

window.toggleLike = toggleLike;
window.toggleComments = toggleComments;
window.submitComment = submitComment;
window.toggleBookmark = toggleBookmark;
window.followUser = followUser;
