// Site-wide client-side behaviour (jQuery).
(function ($) {
  // Confirm dialogs for destructive forms: <form data-confirm="...">
  $(document).on('submit', 'form[data-confirm]', function (e) {
    if (!window.confirm($(this).attr('data-confirm'))) e.preventDefault();
  });

  // ---------- shared validation helpers (mirror helpers.js on the server) ----------
  window.StudySpotValidate = {
    name: function (v, label) {
      v = (v || '').trim();
      if (!/^[A-Za-z]{2,20}$/.test(v)) return label + ' must be 2-20 letters';
      return null;
    },
    username: function (v) {
      v = (v || '').trim();
      if (!/^[A-Za-z0-9]{5,15}$/.test(v)) return 'Username must be 5-15 letters or digits';
      return null;
    },
    email: function (v) {
      v = (v || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Please enter a valid email address';
      return null;
    },
    password: function (v) {
      if (!v || v.length < 8) return 'Password must be at least 8 characters';
      if (/\s/.test(v)) return 'Password cannot contain spaces';
      if (!/[A-Z]/.test(v)) return 'Password must contain an uppercase letter';
      if (!/[a-z]/.test(v)) return 'Password must contain a lowercase letter';
      if (!/[0-9]/.test(v)) return 'Password must contain a digit';
      if (!/[^A-Za-z0-9\s]/.test(v)) return 'Password must contain a special character';
      return null;
    },
    text: function (v, label, min, max) {
      v = (v || '').trim();
      if (v.length < min) return label + (min === 1 ? ' cannot be empty' : ' must be at least ' + min + ' characters');
      if (v.length > max) return label + ' cannot be longer than ' + max + ' characters';
      return null;
    },
    rating: function (v, label) {
      var n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 5) return label + ' rating must be a whole number from 1 to 5';
      return null;
    }
  };

  // ---------- register form ----------
  $('#register-form').on('submit', function (e) {
    var V = window.StudySpotValidate;
    var err =
      V.name($('#firstName').val(), 'First name') ||
      V.name($('#lastName').val(), 'Last name') ||
      V.username($('#username').val()) ||
      V.email($('#email').val()) ||
      V.password($('#password').val()) ||
      ($('#password').val() !== $('#confirmPassword').val() ? 'Passwords do not match' : null);
    if (err) {
      e.preventDefault();
      $('#register-error').text(err);
    }
  });

  // ---------- login form ----------
  $('#login-form').on('submit', function (e) {
    var err = null;
    if (!$('#username').val().trim()) err = 'Please enter your username';
    else if (!$('#password').val()) err = 'Please enter your password';
    if (err) {
      e.preventDefault();
      $('#login-error').text(err);
    }
  });

  // ---------- review form (new + edit) ----------
  $('#review-form').on('submit', function (e) {
    var V = window.StudySpotValidate;
    var err =
      V.rating($('#quietness').val(), 'Quietness') ||
      V.rating($('#seating').val(), 'Seating') ||
      V.rating($('#outlets').val(), 'Outlets') ||
      V.rating($('#overall').val(), 'Overall') ||
      V.text($('#review-text').val(), 'Review', 1, 2000);
    if (err) {
      e.preventDefault();
      $('#review-error').text(err);
    }
  });

    // ---------- change password (AJAX) ----------
  $('#password-form').on('submit', function (e) {
    e.preventDefault();
    var form = this;
    var V = window.StudySpotValidate;
    var $err = $('#password-error').text('');
    var $ok = $('#password-success').text('');
    var data = {
      currentPassword: $('#currentPassword').val(),
      newPassword: $('#newPassword').val(),
      confirmPassword: $('#confirmPassword').val()
    };
    var err =
      (!data.currentPassword ? 'Enter your current password' : null) ||
      V.password(data.newPassword) ||
      (data.newPassword !== data.confirmPassword ? 'New passwords do not match' : null);
    if (err){
      return $err.text(err);
    }

    var $btn = $(form).find('button').prop('disabled', true);
    $.ajax({url: '/account/password', method: 'POST', contentType: 'application/json', data: JSON.stringify(data)})
      .done(function () {
        form.reset();
        $ok.text('Password updated.');
      })
      .fail(function (xhr) {
        $err.text((xhr.responseJSON && xhr.responseJSON.error) || 'Could not update your password.');
      })
      .always(function () {
        $btn.prop('disabled', false);
      });
  });
})(jQuery);
