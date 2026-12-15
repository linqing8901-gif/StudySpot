// Reviews on the study space detail page (jQuery AJAX):
// post a review without reloading, update the averages and distribution bars,
// "helpful" votes, and re-sorting when the sort menu changes.
(function ($) {
  var $form = $('#review-form[data-spot-id]');

  function errorMessage(xhr, fallback) {
    if (xhr && xhr.responseJSON && xhr.responseJSON.error) return xhr.responseJSON.error;
    if (xhr && xhr.status === 401) return 'Please log in first.';
    return fallback;
  }

  // Updates the average boxes and the 5..1 star distribution bars.
  function updateSummary(ratings) {
    if (!ratings || !ratings.count) return;
    $('#no-ratings').addClass('hidden');
    $('#rating-summary').removeClass('hidden');
    $.each(['overall', 'quietness', 'seating', 'outlets'], function (i, key) {
      $('#rating-summary dd[data-rating="' + key + '"]').text(ratings[key]);
    });
    $('#rating-count').text(ratings.count + ' review' + (ratings.count > 1 ? 's' : ''));
    $.each(ratings.distribution, function (i, row) {
      var $row = $('#rating-summary tr[data-stars="' + row.stars + '"]');
      $row.find('.dist-bar').css('width', row.percent + '%');
      $row.find('.dist-number').text(row.count);
      $row.find('.dist-percent').text(row.percent);
    });
  }

  // Builds the list item for a review the viewer just posted (text inserted with .text(), XSS safe).
  function renderOwnReview(r) {
    var $li = $('<li>').addClass('card review').attr('data-review-id', r._id);
    $li.append(
      $('<p>')
        .addClass('review-meta')
        .append($('<strong>').text(r.author.displayName))
        .append(' ')
        .append($('<span>').addClass('muted small').text(r.createdAtLabel))
    );
    $li.append(
      $('<p>')
        .addClass('review-scores small')
        .text(
          'Overall ' + r.ratings.overall +
          ' · Quiet ' + r.ratings.quietness +
          ' · Seating ' + r.ratings.seating +
          ' · Outlets ' + r.ratings.outlets
        )
    );
    $li.append($('<p>').text(r.text));
    var $actions = $('<div>').addClass('small');
    $actions.append($('<span>').addClass('muted').text('0 found this helpful'));
    $actions.append(' · ');
    $actions.append($('<a>').attr('href', '/reviews/' + r._id + '/edit').text('Edit'));
    $actions.append(' · ');
    $actions.append(
      $('<form>')
        .attr({action: '/reviews/' + r._id + '/delete', method: 'POST', 'data-confirm': 'Delete your review?'})
        .addClass('inline')
        .append($('<button>').attr('type', 'submit').addClass('link-btn').text('Delete'))
    );
    $li.append($actions);
    return $li;
  }

  // ---------- post a review ----------
  $form.on('submit', function (e) {
    e.preventDefault();
    var $err = $('#review-error').text('');
    var err = window.StudySpotValidate.reviewForm();
    if (err) {
      $err.text(err);
      return;
    }

    var $btn = $form.find('button[type="submit"]').prop('disabled', true);
    $.ajax({
      url: $form.attr('action'),
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify({
        quietness: $('#quietness').val(),
        seating: $('#seating').val(),
        outlets: $('#outlets').val(),
        overall: $('#overall').val(),
        text: $('#review-text').val()
      })
    })
      .done(function (res) {
        var r = res.review;
        $('#no-reviews').remove();
        $('#review-list').prepend(renderOwnReview(r));
        $('.review-sort').removeClass('hidden');
        updateSummary(res.ratings);
        // One review per user: swap the form for the "you reviewed this" note
        $('#review-form-box').remove();
        $('#own-review-date').text(r.createdDateLabel);
        $('#own-review-edit').attr('href', '/reviews/' + r._id + '/edit');
        $('#own-review-note').removeClass('hidden');
      })
      .fail(function (xhr) {
        $err.text(errorMessage(xhr, 'Could not post your review.'));
        $btn.prop('disabled', false);
      });
  });

  // ---------- "helpful" votes ----------
  $(document).on('click', '.helpful-btn', function () {
    var $btn = $(this).prop('disabled', true);
    $.ajax({url: '/reviews/' + $btn.attr('data-review-id') + '/helpful', method: 'POST', dataType: 'json'})
      .done(function (res) {
        $btn.attr('aria-pressed', res.helpful ? 'true' : 'false');
        $btn.find('.helpful-count').text(res.helpfulCount);
      })
      .fail(function (xhr) {
        window.alert(errorMessage(xhr, 'Could not record your vote.'));
      })
      .always(function () {
        $btn.prop('disabled', false);
      });
  });

  // ---------- sorting: submit as soon as the menu changes (button stays for no-JS) ----------
  $('#reviewSort').on('change', function () {
    $(this).closest('form').trigger('submit');
  });
})(jQuery);
