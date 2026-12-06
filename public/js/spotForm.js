// Submit / edit study space form: client-side validation + live duplicate check (AJAX).
(function ($) {
  var $form = $('#spot-form');
  if (!$form.length) return;

  var $warning = $('#duplicate-warning');
  var $confirmWrapper = $('#confirm-wrapper');
  var $confirm = $('#confirmNotDuplicate');
  var excludeId = $form.attr('data-exclude-id') || '';
  var duplicateFound = $warning.hasClass('hidden') ? false : true;
  var timer = null;

  function showDuplicate(dup) {
    duplicateFound = !!dup;
    if (dup) {
      $warning
        .empty()
        .append('A listing already exists for this building and area: ')
        .append($('<a>').attr('href', '/spots/' + dup._id).text(dup.name))
        .append('. If your space is really different, confirm below.')
        .removeClass('hidden');
      $confirmWrapper.removeClass('hidden');
    } else {
      $warning.addClass('hidden').empty();
      $confirmWrapper.addClass('hidden');
      $confirm.prop('checked', false);
    }
  }

  function checkDuplicate() {
    var building = $('#building').val().trim();
    var room = $('#roomOrArea').val().trim();
    if (!building || !room) return showDuplicate(null);
    $.ajax({
      url: '/api/spots/check-duplicate',
      method: 'GET',
      data: {building: building, roomOrArea: room, excludeId: excludeId}
    })
      .done(function (res) {
        showDuplicate(res.duplicate);
      })
      .fail(function () {
        // If the check fails we let the server make the final decision on submit
        showDuplicate(null);
      });
  }

  $('#building, #roomOrArea').on('input', function () {
    clearTimeout(timer);
    timer = setTimeout(checkDuplicate, 400);
  });

  $form.on('submit', function (e) {
    var V = window.StudySpotValidate;
    var err =
      V.text($('#name').val(), 'Space name', 2, 100) ||
      V.text($('#building').val(), 'Building', 2, 100) ||
      V.text($('#roomOrArea').val(), 'Room or area', 1, 100) ||
      V.text($('#description').val(), 'Description', 10, 1000) ||
      ($form.find('input[name="studyTypes"]:checked').length === 0 ? 'Select at least one study type' : null) ||
      (!$('#noiseLevel').val() ? 'Select the expected noise level' : null) ||
      (duplicateFound && !$confirm.is(':checked')
        ? 'A similar listing exists. Confirm that your space is different, or open the existing listing.'
        : null);
    if (err) {
      e.preventDefault();
      $('#spot-form-error').text(err);
    }
  });
})(jQuery);
