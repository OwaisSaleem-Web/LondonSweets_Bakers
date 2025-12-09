// ============================================================================
// LONDON BAKERS - E-COMMERCE SCRIPT (Cart, Auth, Orders, UI Updates)
// ============================================================================
// This script handles: 
// 1. Shopping cart functionality (add/remove/update)
// 2. User authentication (login/register/logout)
// 3. Order processing and checkout
// 4. Dynamic UI updates (navbar, cart, notifications)
// 5. Arrow scroll behavior & product category sticky scroll
// ============================================================================

(function () {

  // Storage keys used to store and load data from localStorage
  const CART_KEY = 'londonbakers_cart_v1';
  const USERS_KEY = 'londonbakers_users_v1';
  const CURRENT_USER_KEY = 'londonbakers_current_user_v1';
  const ORDER_KEY = 'londonbakers_order_v1';

  // ==========================================================================
  // CART SYSTEM
  // ==========================================================================

  /**
   * Read cart from localStorage
   * @returns {Array} cart items
   */
  function readCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  /**
   * Write cart to storage + update UI
   */
  function writeCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartUI();
  }

  /**
   * Completely clears all cart items
   */
  function clearCart() {
    localStorage.removeItem(CART_KEY);
    updateCartUI();
  }

  /**
   * Add item to cart OR increase quantity
   */
  function addToCart(item) {
    const cart = readCart();
    const exists = cart.find(i => i.id === item.id);

    if (exists) {
      exists.qty += 1;
    } else {
      cart.push({ ...item, qty: 1 });
    }

    writeCart(cart);
    showCartNotification(item.name, cart.find(i => i.id === item.id).qty);
  }

  /**
   * Updates visual cart items + totals
   */
  function updateCartUI() {
    const cart = readCart();
    const count = cart.reduce((sum, i) => sum + i.qty, 0);
    $('#cart-count').text(count);

    if (!$('#cart-items').length) return;

    const $wrap = $('#cart-items');
    $wrap.empty();

    if (cart.length === 0) {
      $wrap.append('<p class="text-muted">Your cart is empty.</p>');
      $('#cart-total').text('USD 0.00');
      $('#checkout').hide();
      return;
    }

    let total = 0;

    cart.forEach((it, idx) => {
      total += it.price * it.qty;

      const $row = $(`
        <div class="d-flex justify-content-between align-items-center mb-2 cart-row bg-dark p-2 rounded">
          <div class="d-flex align-items-center">
            ${it.image ? `<img src="${it.image}" style="width:50px;height:50px;object-fit:cover;margin-right:10px;">` : ''}
            <div>
              <strong>${it.name}</strong><br>
              USD ${(it.price * it.qty).toFixed(2)}
            </div>
          </div>
          <div class="d-flex align-items-center">
            <button class="btn btn-sm btn-outline-light me-1 minus" data-i="${idx}">-</button>
            <span class="me-1">${it.qty}</span>
            <button class="btn btn-sm btn-outline-light me-2 plus" data-i="${idx}">+</button>
            <button class="btn btn-sm btn-danger remove" data-i="${idx}">Delete</button>
          </div>
        </div>
      `);

      $wrap.append($row);
    });

    $('#cart-total').text('USD ' + total.toFixed(2));
    $('#checkout').show();
  }

  /**
   * Shows notification after adding item
   */
  function showCartNotification(itemName, qty) {
    const $notif = $(`
      <div class="cart-notification" 
      style="position:fixed;top:20px;right:20px;background:#ffc107;color:#000;padding:10px;border-radius:5px;z-index:9999;">
        ✅ Added "${itemName}" (Qty: ${qty})
      </div>`);

    $('body').append($notif);
    $notif.fadeIn(200).delay(1500).fadeOut(500, () => $notif.remove());
  }

  // ==========================================================================
  // USER AUTHENTICATION
  // ==========================================================================

  /**
   * Returns logged in user OR null
   */
  function getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem(CURRENT_USER_KEY));
    } catch {
      return null;
    }
  }

  /**
   * Checks if any user is logged in
   */
  function isLoggedIn() {
    return getCurrentUser() !== null;
  }

  /**
   * Register new user → save & auto login
   */
  function registerUser(name, email, password) {
    let users = [];

    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {}

    if (users.find(u => u.email === email)) {
      return { success: false, message: "Email already exists!" };
    }

    const newUser = {
      id: Date.now(),
      name,
      email,
      password,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    loginUser(email, password);

    return { success: true, user: newUser };
  }

  /**
   * Login user
   */
  function loginUser(email, password) {
    let users = [];

    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {}

    const user = users.find(u => u.email === email && u.password === password);

    if (!user) {
      return { success: false, message: "Invalid email or password" };
    }

    const sanitized = { ...user };
    delete sanitized.password;

    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(sanitized));

    return { success: true, user: sanitized };
  }

  /**
   * LOGOUT FUNCTION (Updated)
   * Clears user session + cart automatically
   */
  function logoutUser() {
    localStorage.removeItem(CURRENT_USER_KEY);
    clearCart();  // ⭐ Auto clear cart on logout
    return { success: true };
  }

  /**
   * Forces user login before accessing a page
   */
  function requireLogin(redirectUrl = 'login.html') {
    if (!isLoggedIn()) {
      window.location.href = redirectUrl;
      return false;
    }
    return true;
  }

  // ==========================================================================
  // ORDER SYSTEM
  // ==========================================================================

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /**
   * Validate & process checkout form
   */
  function processCheckoutForm() {
    const cart = readCart();
    if (!cart.length) {
      alert("Your cart is empty!");
      return false;
    }

    const name = $('#user-name').val().trim();
    const email = $('#user-email').val().trim();
    const phone = $('#user-phone').val().trim();
    const address = $('#user-address').val().trim();

    let valid = true;

    function showError(sel, msg) {
      $(sel).addClass("is-invalid");
      $(sel).siblings(".invalid-feedback").text(msg);
    }
    function clearError(sel) {
      $(sel).removeClass("is-invalid");
      $(sel).siblings(".invalid-feedback").text("");
    }

    clearError('#user-name');
    clearError('#user-email');
    clearError('#user-phone');
    clearError('#user-address');

    if (!/^[A-Za-z ]{3,}$/.test(name)) {
      showError('#user-name', "Enter valid name");
      valid = false;
    }

    if (!email.includes('@')) {
      showError('#user-email', "Invalid email");
      valid = false;
    }

    if (!/^\d{11,}$/.test(phone)) {
      showError('#user-phone', "Phone must be 11 digits");
      valid = false;
    }

    if (address.length < 5) {
      showError('#user-address', "Enter a full address");
      valid = false;
    }

    if (!valid) return false;

    const total = round2(cart.reduce((s, i) => s + i.price * i.qty, 0));

    const order = {
      id: "ORD-" + Date.now(),
      cart,
      total,
      user: { name, email, phone, address },
      date: new Date().toISOString(),
      status: "pending"
    };

    localStorage.setItem(ORDER_KEY, JSON.stringify(order));

    clearCart();

    window.location.href = "thankyou.html";
    return true;
  }

  // ==========================================================================
  // NAVBAR SYSTEM
  // ==========================================================================

  /**
   * Updates navbar login/register dropdown
   */
  function updateNavbar() {
    const nav = document.getElementById("nav-account");
    if (!nav) return;

    const user = getCurrentUser();

    if (user) {
      nav.innerHTML = `
        <li class="nav-item dropdown">
          <a class="nav-link dropdown-toggle d-flex align-items-center" data-bs-toggle="dropdown" href="#">
            <i class="ri-user-3-line me-1"></i> ${user.name}
          </a>
          <ul class="dropdown-menu dropdown-menu-end">
            <li><a class="dropdown-item" href="cart.html">My Orders</a></li>
            <li><hr class="dropdown-divider"></li>
            <li><a id="logoutBtn" class="dropdown-item text-danger" href="#">Logout</a></li>
          </ul>
        </li>
      `;

      // ⭐ Logout event (Updated to clear cart)
      setTimeout(() => {
        const btn = document.getElementById("logoutBtn");
        if (btn) {
          btn.addEventListener("click", e => {
            e.preventDefault();
            logoutUser();   // ⭐ logout + clear cart
            window.location.href = "index.html";
          });
        }
      }, 100);

    } else {
      nav.innerHTML = `
        <li class="nav-item">
          <div class="d-flex align-items-center">
            <a class="nav-link px-2" href="login.html">Login</a>
            <span class="text-light opacity-50 px-1">/</span>
            <a class="nav-link px-2" href="register.html">Register</a>
          </div>
        </li>
      `;
    }
  }

  // ==========================================================================
  // EVENT HANDLERS
  // ==========================================================================

  $(document).on("click", ".add-to-cart", function () {
    if (!isLoggedIn()) {
      alert("Please login to add items.");
      window.location.href = "login.html";
      return;
    }

    const $btn = $(this);

    addToCart({
      id: $btn.data("id"),
      name: $btn.data("name"),
      price: parseFloat($btn.data("price")),
      image: $btn.closest(".product-card").find("img").attr("src") || ""
    });
  });

  $(document).on("click", ".minus", function () {
    const i = $(this).data("i");
    const cart = readCart();
    if (!cart[i]) return;

    cart[i].qty--;
    if (cart[i].qty <= 0) cart.splice(i, 1);
    writeCart(cart);
  });

  $(document).on("click", ".plus", function () {
    const i = $(this).data("i");
    const cart = readCart();
    if (!cart[i]) return;

    cart[i].qty++;
    writeCart(cart);
  });

  $(document).on("click", ".remove", function () {
    const i = $(this).data("i");
    const cart = readCart();
    if (!cart[i]) return;

    cart.splice(i, 1);
    writeCart(cart);
  });

  $("#clear-cart").click(function () {
    clearCart();
  });

  // ==========================================================================
  // PAGE LOAD
  // ==========================================================================
  $(document).ready(function () {

    updateCartUI();
    updateNavbar();

    // Register form
    if ($('#registerForm').length) {
      $('#registerForm').submit(function (e) {
        e.preventDefault();

        const name = $('#name').val().trim();
        const email = $('#email').val().trim();
        const password = $('#password').val();

        if (name.length < 2) return alert("Name must be at least 2 characters");
        if (!email.includes("@")) return alert("Invalid email");
        if (password.length < 6) return alert("Password must be at least 6 chars");

        const res = registerUser(name, email, password);

        if (res.success) {
          alert("Registration successful!");
          window.location.href = "index.html";
        } else {
          alert(res.message);
        }
      });
    }

    // Login form
    if ($('#loginForm').length) {
      $('#loginForm').submit(function (e) {
        e.preventDefault();

        const email = $('#loginEmail').val().trim();
        const password = $('#loginPassword').val();

        if (!email.includes("@")) return alert("Invalid email");
        if (!password.length) return alert("Enter password");

        const res = loginUser(email, password);

        if (res.success) {
          alert("Login successful!");
          window.location.href = "index.html";
        } else {
          alert(res.message);
        }
      });
    }

    // Checkout form
    $(document).on('submit', '#checkoutForm', function (e) {
      e.preventDefault();
      processCheckoutForm();
    });

    // Thank you page order summary
    if ($('#order-summary').length) {
      const order = JSON.parse(localStorage.getItem(ORDER_KEY) || '{}');

      if (order.cart?.length) {
        let html = `<ul class="list-group mb-3">`;

        order.cart.forEach(item => {
          html += `
            <li class="list-group-item d-flex justify-content-between bg-dark text-white border-0 mb-2 rounded">
              <div><strong>${item.name}</strong> (${item.qty} x $${item.price})</div>
              <span class="text-warning">$${(item.qty * item.price).toFixed(2)}</span>
            </li>
          `;
        });

        html += `</ul><h5 class="text-white">Total: <span class="text-warning">$${order.total}</span></h5>`;

        $('#order-summary').html(html);
      } else {
        $('#order-summary').html("<p class='text-white'>No order found.</p>");
      }
    }

  });

  // ==========================================================================
  // ARROW SCROLL FUNCTION
  // ==========================================================================
  document.addEventListener("scroll", function () {
    const firstCard = document.getElementById("firstCard");
    const stickyArrow = document.getElementById("stickyArrow");

    if (!firstCard || !stickyArrow) return;

    if (window.scrollY > firstCard.offsetTop + firstCard.offsetHeight) {
      stickyArrow.classList.remove("d-none");
      stickyArrow.classList.add("fixed-arrow");
    } else {
      stickyArrow.classList.add("d-none");
      stickyArrow.classList.remove("fixed-arrow");
    }
  });

})();

// ============================================================================
// PRODUCT BAR STICKY SCROLL
// ============================================================================

const stickySection = document.getElementById("stickyChocolates");
const carousel = document.querySelector(".carousel");

window.addEventListener("scroll", () => {
  const bottom = carousel.offsetHeight;

  if (window.scrollY > bottom) {
    stickySection.classList.add("sticky-active");
  } else {
    stickySection.classList.remove("sticky-active");
  }
});

// ============================================================================
// NAVBAR ACTIVE PAGE HIGHLIGHT
// ============================================================================
const currentPage = window.location.pathname.split("/").pop();
document.querySelectorAll('.navbar .nav-link').forEach(link => {
  if (link.getAttribute("href") === currentPage) {
    link.classList.add("active");
  }
});
