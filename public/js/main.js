// Site-wide client-side behaviour (jQuery).
(function ($) {
  // Confirm dialogs for destructive forms: <form data-confirm="...">
  $(document).on('submit', 'form[data-confirm]', function (e) {
    if (!window.confirm($(this).attr('data-confirm'))) e.preventDefault();
  });

  // "Show password" checkboxes: <input type="checkbox" class="show-password" data-targets="#a,#b">
  $(document).on('change', '.show-password', function () {
    $($(this).attr('data-targets')).attr('type', this.checked ? 'text' : 'password');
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

    // ---------- favorite toggle on cards (AJAX) ----------
  $(document).on('click', '.card-fav-btn', function () {
    var $btn = $(this).prop('disabled', true);
    $.ajax({url: '/api/favorites/' + $btn.attr('data-spot-id'), method: 'POST'})
      .done(function (res) {
        $btn.attr('aria-pressed', String(res.favorited)).text(res.favorited ? '\u2665 Saved' : '\u2661 Save');
        if (!res.favorited && $('#favorites-grid').length) {
          $btn.closest('.spot-card').remove();
          if(!$('#favorites-grid .spot-card').length){
            window.location.reload();
          }
        }
      })
      .fail(function (xhr) {
        window.alert((xhr.responseJSON && xhr.responseJSON.error) || 'Could not update favorites.');
      })
      .always(function () {
        $btn.prop('disabled', false);
      });
  });

  // ---------- review form (new + edit): inline validation ----------
  // Each field is checked when the user leaves it, and the message appears right under it.
  var reviewFields = [
    {id: 'quietness', check: function (v) { return window.StudySpotValidate.rating(v, 'Quietness'); }},
    {id: 'seating', check: function (v) { return window.StudySpotValidate.rating(v, 'Seating'); }},
    {id: 'outlets', check: function (v) { return window.StudySpotValidate.rating(v, 'Outlets'); }},
    {id: 'overall', check: function (v) { return window.StudySpotValidate.rating(v, 'Overall'); }},
    {id: 'review-text', check: function (v) { return window.StudySpotValidate.text(v, 'Review', 1, 2000); }}
  ];

  function checkReviewField(field) {
    var $input = $('#' + field.id);
    var err = field.check($input.val());
    $('#' + field.id + '-error').text(err || '');
    $input.attr('aria-invalid', err ? 'true' : 'false');
    return err;
  }

  // Returns the first error message (or null) and marks every invalid field.
  window.StudySpotValidate.reviewForm = function () {
    var first = null;
    for (var i = 0; i < reviewFields.length; i++) {
      var err = checkReviewField(reviewFields[i]);
      if (err && !first) first = err;
    }
    return first;
  };

  $.each(reviewFields, function (i, field) {
    $(document).on('blur', '#' + field.id, function () {
      if ($('#review-form').length) checkReviewField(field);
    });
  });

  function updateReviewCount() {
    var $text = $('#review-text');
    if ($text.length) $('#review-text-count').text($text.val().length + ' / 2000');
  }
  $(document).on('input', '#review-text', updateReviewCount);
  updateReviewCount();

  // The edit page submits normally; the detail page form (data-spot-id) is sent with AJAX in reviews.js.
  $('#review-form').not('[data-spot-id]').on('submit', function (e) {
    var err = window.StudySpotValidate.reviewForm();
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
