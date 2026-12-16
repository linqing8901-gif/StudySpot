// Study space detail page: favorites, crowd check-ins, comments and replies via jQuery AJAX.
(function ($) {
  var $page = $('.spot-detail');
  if (!$page.length) return;
  var spotId = $page.attr('data-spot-id');

  // Build DOM with .text() so user content is never inserted as HTML (XSS safe)
  function badge(level, label) {
    return $('<span>').addClass('badge badge-' + level).text(label);
  }

  function errorMessage(xhr, fallback) {
    if (xhr && xhr.responseJSON && xhr.responseJSON.error) return xhr.responseJSON.error;
    if (xhr && xhr.status === 401) return 'Please log in first.';
    return fallback;
  }

  // ---------- favorite toggle ----------
  $('#favorite-btn').on('click', function () {
    var $btn = $(this);
    $btn.prop('disabled', true);
    $.ajax({url: '/api/favorites/' + spotId, method: 'POST'})
      .done(function (res) {
        $btn.attr('aria-pressed', res.favorited ? 'true' : 'false');
        $btn.html(res.favorited ? '&#9829; Saved to favorites' : '&#9825; Add to favorites');
      })
      .fail(function (xhr) {
        window.alert(errorMessage(xhr, 'Could not update favorites.'));
      })
      .always(function () {
        $btn.prop('disabled', false);
      });
  });

    // ---------- automatic crowd status refresh ----------
  function refreshCrowdStatus() {
    $.ajax({
      url: '/api/spots/' + spotId + '/status',
      method: 'GET',
      cache: false
    })
      .done(function (res) {
        var $current = $('.crowd-current');
        var status = res.status;

        var summary = res.summary;

        if (summary) {
          $('#summary-total').text(summary.total);
          $('#summary-low').text(summary.low);
          $('#summary-moderate').text(summary.moderate);
          $('#summary-busy').text(summary.busy);
        }

        $('#crowd-refresh-error').text('');

        if (!status) {
          if ($current.text().trim() !== 'No recent reports') {
            $current.empty().append(
              badge('none', 'No recent reports')
                .attr('data-spot-status', '')
            );
          }
          return;
        }

        var $updated = $('<span>')
          .append(badge(status.crowdLevel, status.crowdLevelLabel)
            .attr('data-spot-status', ''))
          .append(' ')
          .append($('<span>').addClass('muted small')
            .text('reported ' + status.createdAtLabel));

        if ($current.text().trim() !== $updated.text().trim()) {
          $current.empty().append($updated.contents());
        }
      })
      .fail(function (xhr) {
        $('#crowd-refresh-error').text(
          errorMessage(xhr, 'Could not refresh crowd status. Will retry automatically.')
        );
      });
  }

  setInterval(refreshCrowdStatus, 60000);

  // ---------- crowd check-in ----------
  $('#checkin-form').on('submit', function (e) {
    e.preventDefault();
    var $form = $(this);
    var $err = $('#checkin-error').text('');
    var level = $form.find('input[name="crowdLevel"]:checked').val();
    if (!level) return $err.text('Choose Low, Moderate or Busy.');

    $form.find('button').prop('disabled', true);
    $.ajax({
      url: '/api/spots/' + spotId + '/checkins',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({crowdLevel: level})
    })
      .done(function (res) {
        var c = res.checkIn;
        // Update the "right now" badge
        $('.crowd-current')
          .empty()
          .append(badge(c.crowdLevel, c.crowdLevelLabel).attr('data-spot-status', ''))
          .append(' ')
          .append($('<span>').addClass('muted small').text('reported ' + c.createdAtLabel));
        // Add to the history list
        $('#no-history').remove();
        $('#checkin-history').prepend(
          $('<li>')
            .append(badge(c.crowdLevel, c.crowdLevelLabel))
            .append(' ' + c.createdAtLabel + ' by ')
            .append($('<span>').text(c.author.displayName))
        );
        $form.find('input[name="crowdLevel"]').prop('checked', false);
        refreshCrowdStatus();
      })
      .fail(function (xhr) {
        $err.text(errorMessage(xhr, 'Could not submit your report.'));
      })
      .always(function () {
        $form.find('button').prop('disabled', false);
      });
  });

  // ---------- comments ----------
  function renderComment(c, isReply) {
    var $li = $('<li>')
      .addClass(isReply ? 'reply' : 'card comment')
      .attr('data-comment-id', c._id);
    $li.append(
      $('<p>')
        .addClass('review-meta')
        .append($('<strong>').text(c.author.displayName))
        .append(' ')
        .append($('<span>').addClass('muted small').text(c.createdAtLabel)
        .append($('<span>').addClass('edit-time')))
    );
    $li.append($('<p>').addClass('comment-text').text(c.text));

    // Edit / Delete links (it is the viewer's own comment, since they just posted it)
    var $actions = $('<div>').addClass('small');
    $actions.append($('<a>').addClass('edit-comment').attr('href', '/comments/' + c._id + '/edit').text('Edit'));
    $actions.append(' · ');
    $actions.append(
      $('<form>')
        .attr({action: '/comments/' + c._id + '/delete', method: 'POST'})
        .addClass('inline')
        .attr('data-confirm', isReply ? 'Delete your reply?' : 'Delete your comment?')
        .append($('<button>').attr('type', 'submit').addClass('link-btn').text('Delete'))
    );
    if (!isReply) {
      $actions.append(' · ');
      $actions.append(
        $('<button>').attr({type: 'button', 'data-parent-id': c._id, 'aria-expanded': 'false', 'aria-controls': 'reply-form-' + c._id}).addClass('link-btn reply-toggle').text('Reply')
      );
    }
    $li.append($actions);

    if (!isReply) {
      $li.append($('<p>').addClass('muted small reply-count').text('0 replies'));
      $li.append($('<ul>').addClass('plain-list replies'));
      // Hidden reply form, same markup as the server-rendered one
      var $form = $('<form>').attr('id', 'reply-form-' + c._id).addClass('form reply-form hidden').attr({'data-spot-id': spotId, 'data-parent-id': c._id});
      $form.append($('<label>').attr('for', 'reply-' + c._id).addClass('visually-hidden').text('Your reply'));
      $form.append(
        $('<textarea>').attr({id: 'reply-' + c._id, name: 'text', rows: 2, required: true, maxlength: 1000, placeholder: 'Write a reply'})
      );
      $form.append($('<p>').addClass('form-error').attr({role: 'alert', 'aria-live': 'polite'}));
      $form.append($('<button>').attr('type', 'submit').addClass('btn btn-small').text('Post reply'));
      $li.append($form);
    }
    return $li;
  }

  function postComment(text, parentId, $err, done) {
    var V = window.StudySpotValidate;
    var err = V.text(text, 'Comment', 1, 1000);
    if (err) return $err.text(err);
    $err.text('');
    $.ajax({
      url: '/comments/spot/' + spotId,
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({text: text, parentCommentId: parentId || null})
    })
      .done(function (res) {
        done(res.comment);
      })
      .fail(function (xhr) {
        $err.text(errorMessage(xhr, 'Could not post your comment.'));
      });
  }

  $('#comment-form').on('submit', function (e) {
    e.preventDefault();
    var $form = $(this);
    postComment($('#comment-text').val(), null, $('#comment-error'), function (c) {
      $('#no-threads').remove();
      $('#thread-list').append(renderComment(c, false));
      $('#comment-status').text('Comment posted.');
      $form[0].reset();
    });
  });

  $(document).on('click', '.reply-toggle', function () {
    var parentId = $(this).attr('data-parent-id');
    var $replyForm = $('.reply-form[data-parent-id="' + parentId + '"]');
    $replyForm.toggleClass('hidden');
    $(this).attr('aria-expanded', !$replyForm.hasClass('hidden'));
    if (!$replyForm.hasClass('hidden')) $replyForm.find('textarea').trigger('focus');
  });

  $(document).on('submit', '.reply-form', function (e) {
    e.preventDefault();
    var $form = $(this);
    var parentId = $form.attr('data-parent-id');
    var $err = $form.find('.form-error');
    postComment($form.find('textarea').val(), parentId, $err, function (c) {
      const thread = $form.closest('.comment');
      thread.children('.replies').append(renderComment(c, true));
      const count = thread.find('.reply > .comment-text').length;
      thread.children('.reply-count').text(count + (count === 1 ? ' reply' : ' replies'));
      thread.find('.reply-toggle').attr('aria-expanded', 'false').trigger('focus');
      $('#comment-status').text('Reply posted.')
      $form[0].reset();
      $form.addClass('hidden');
    });
  });


  //EDIT COMMENTS AND REPLIES
  function renderEditForm(commentId, text) {
    var id = 'edit-' + commentId;
    var $form = $('<form>').addClass('form edit-form');
    $form.append($('<label>').attr('for', id).text('Edit comment'));
    $form.append(
      $('<textarea>')
      .attr({id: id, rows: 3, required: true, maxlength: 1000})
      .val(text)
    );
    $form.append($('<p>').addClass('form-error').attr('role', 'alert'));
    $form.append($('<button>').attr('type', 'submit').addClass('btn').text('Save changes'));
    $form.append($('<button>').attr('type', 'button').addClass('btn btn-secondary').text('Cancel'));
    return $form;
  }

  function editComment($form, url, done) {
    var V = window.StudySpotValidate;
    var text = $form.find('textarea').val();
    var $err = $form.find('.form-error');
    var err = V.text(text, 'Comment', 1, 1000);
    if(err) return $err.text(err);
    $err.text('');

    $form.find('button').prop('disabled', true);
    $.ajax({
      url: url + '/ajax',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({text: text})
    })
    .done(function(res) {
      done(res);
    })
    .fail(function (xhr) {
      $err.text(errorMessage(xhr, 'Could not save changes.'));
      $form.find('button').prop('disabled', false);
    });
  }

  $('#thread-list').on('click', '.edit-comment', function (e) {
    
    var $link = $(this);
    var $li = $link.closest('li[data-comment-id]');
    var $original = $li.children('.comment-text');
    var $actions = $link.parent();
    if($original.length !== 1) return;
    if(!$actions.is('div.small, p.small') || $actions.has($original).length){
      $actions = $link;
    }

    var $form = renderEditForm($li.attr('data-comment-id'), $original.text());

    e.preventDefault();
    $original.after($form);
    $original.hide();
    $actions.hide();
    $form.find('textarea').trigger('focus');

    function closeEditor(){
      $form.remove();
      $original.show();
      $actions.show();
      $link.trigger('focus');
    }

    $form.find('button[type="button"]').on('click', closeEditor);
    $form.on('submit', function (e) {
      e.preventDefault();
      editComment($form, $link.attr('href'), function (res){
        $original.text(res.text);
        $li.children('.review-meta').find('.edit-time').text(' (edited ' + res.updatedAtLabel + ')');
        closeEditor();
        $('#comment-status').text('Changes saved.');
      });
    });
  });

  //TEMPORARY NOTICES
  function renderNotice(res){
    var notice = res.notice;
    var $li = $('<li>').addClass('notice notice-' + notice.type);
    $li.append($('<strong>').text(notice.typeLabel + ': '));
    $li.append($('<span>').text(notice.text));
    $li.append($('<span>').addClass('muted small').text(' - ' + res.author + ', until ' + res.endsAtLabel + ' '));
    $li.append(
      $('<form>')
        .attr({action: '/notices/' + notice._id + '/delete', method: 'POST'})
        .addClass('inline')
        .attr('data-confirm', 'Remove this notice?')
        .append($('<button>').attr('type', 'submit').addClass('link-btn').text('Remove'))
    );
    return $li;
  }

  function postNotice($form, done){
    var V = window.StudySpotValidate;
    var text = $('#notice-text').val();
    var $err = $form.find('.form-error');
    var err = V.text(text, 'Notice text', 1, 300);
    if (err) return $err.text(err);

    var end = new Date($('#endsAt').val());
    var duration = end.getTime() - Date.now();
    if(isNaN(duration) || duration <= 0 || duration > (14*24*60*60*1000)){
      return $err.text('Choose a future time within the next 14 days.');
    }

    $err.text('');
    $form.find('button').prop('disabled', true);
    $.ajax({
      url: $form.attr('action') + '/ajax',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({type: $('#type').val(), text: text, endsAt: end.toISOString()})
    })
    .done(function (res) {
      done(res);
    })
    .fail(function (xhr){
      $err.text(errorMessage(xhr, 'Could not post the notice.'));
    })
    .always(function () {
      $form.find('button').prop('disabled', false);
    });
  }

  $('#notice-form').on('submit', function(e) {
    e.preventDefault();
    var $form = $(this);
    postNotice($form, function (res) {
      $('#no-notices').remove();
      $('#active-notices').prepend(renderNotice(res));
      $form[0].reset();
      $('#post-notice').prop('open', false).find('summary').trigger('focus');
      $('#notice-status').text('Notice posted.');
    });
  });
})(jQuery);
