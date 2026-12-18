/* troon.kr 자료실: 열람 전용 보호 (다운로드·인쇄·드래그 차단) */
(function(){
  var area = document.getElementById('pages');
  var stop = function(e){ e.preventDefault(); return false; };
  document.addEventListener('contextmenu', function(e){ if (area && area.contains(e.target)) stop(e); });
  document.addEventListener('dragstart', stop);
  document.addEventListener('selectstart', function(e){ if (area && area.contains(e.target)) stop(e); });
  document.addEventListener('keydown', function(e){
    var k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'p')) stop(e);
  });
  window.addEventListener('beforeprint', function(){ document.body.classList.add('printing'); });
  window.addEventListener('afterprint', function(){ document.body.classList.remove('printing'); });
})();
