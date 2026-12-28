| Workbench: a window of three text panes, reva-fork's stand-in for the
| large IUP programs it runs (README.md here says what it covers and why).
|
|   workbench      open the window; its close box goes back to ok>
|
| Output shows what the last line printed, Notes is where lines are typed
| and run, Log keeps every line run.  F1 in the window lists the keys.

needs compat/reva70
needs ui/gui
with~ ~ui  with~ ~iup

variable wb-dlg    variable wb-out    variable wb-notes   variable wb-log
variable wb-last   variable wb-stack  variable wb-second

| ---- What a word prints, caught in a buffer --------------------------
8000 constant wb-max
create wb-buf wb-max 1+ allot   variable wb-n
variable wb-emit0   variable wb-type0   variable wb-char

: wb-text ( -- a n )  wb-buf wb-n @ ;
: wb-type ( a n -- )
  wb-max wb-n @ - min  >r wb-buf wb-n @ + r@ move  r> wb-n +! ;
: wb-emit ( c -- )  wb-char c!  wb-char 1 wb-type ;
: wb-catch ( -- )
  0 wb-n !  ['] emit @ wb-emit0 !  ['] type @ wb-type0 !
  ['] wb-emit is emit  ['] wb-type is type ;
: wb-release ( -- )  wb-emit0 @ is emit  wb-type0 @ is type ;

| ---- The window's parts ----------------------------------------------
: wb-out! ( a n -- )  wb-out @ -rot setval drop ;
: wb-log+ ( a n -- )  wb-log @ -rot " APPEND" attr drop ;

| The stack, top last, in hex.  wb-d0: the depth when the window opened.
| A line may take more than there is: depth is then a huge number (it is
| unsigned), so wb-depth makes it signed and wb-repair fills the gap.
variable wb-d0
: wb-depth ( -- n )  depth wb-d0 @ -  4 * 4 / ;
: wb-repair ( -- )  wb-depth -1 > if ;then  0 wb-repair ;
: wb-.stack ( -- )
  wb-depth  ." stack (" dup (.) type ." )"
  dup 0 > if
    base @ >r 16 base !
    dup 0 do space dup i - pick (.) type loop
    r> base !
  then drop ;
: wb-stack! ( -- )
  wb-catch wb-.stack wb-release  wb-stack @ wb-text title drop ;

| ---- Running a line --------------------------------------------------
create wb-line 256 allot
: wb-ran ( -- )  wb-text wb-out!  wb-stack!  wb-line count wb-log+ ;
| catch does not put the interpreter's source back after a throw out of
| eval (step local-catch-source), so it is kept here.
variable wb-src   variable wb-in   variable wb-tp
: wb-eval ( a n -- ... )
  ~sys.src @ wb-src !  ~sys.>in @ wb-in !  ~sys.tp @ wb-tp !
  ['] eval catch
  wb-src @ ~sys.src !  wb-in @ ~sys.>in !  wb-tp @ ~sys.tp !
  ?dup if >r 2drop r> ." caught " . then ;
: wb-run-line ( -- )
  wb-last @ wb-line count title drop
  wb-catch  wb-line count wb-eval
  wb-release wb-repair wb-ran ;

| Work a key or button queues: it runs on the program's own stack, after
| the callback returned.
: wb-later-run ( -- )  { wb-run-line gui-default } add-callback gui-default ;

| F6 and Shift-F6 run the caret's line or the selection of the pane the
| key was pressed in, Notes or the Log (a variable holding it); in the
| Output (which has the keyboard first) they run Notes'.
: wb-caret-line ( pane -- a n )  @ caret-y? line-text? rot drop ;
: wb-selection ( pane -- a n )  @ selected-text? rot drop ;
: wb-take ( a n -- )  255 min wb-line place ;
: wb-caret-of ( pane -- )  wb-caret-line wb-take wb-later-run ;
: wb-selection-of ( pane -- )
  wb-selection dup 0if 2drop gui-default ;then wb-take wb-later-run ;

: wb-run-caret  wb-notes wb-caret-of ;
: wb-run-selection  wb-notes wb-selection-of ;
: wb-log-caret  wb-log wb-caret-of ;
: wb-log-selection  wb-log wb-selection-of ;
: wb-run-again  wb-later-run ;

| ---- Notes, kept in workbench.txt ------------------------------------
: wb-file ( -- a n )  " workbench.txt" ;
: wb-save
  wb-file creat >r  wb-notes @ getval rot drop  r@ write  r> close
  wb-last @ " saved workbench.txt" title drop  gui-default ;
: wb-notes+ ( a n -- )  wb-notes @ -rot " APPEND" attr drop ;
: wb-first-notes ( -- )
  " 6 7 * ." wb-notes+
  " 11 22 33" wb-notes+
  " : stars 0 do '* emit loop ;  12 stars" wb-notes+
  " + ." wb-notes+
  " nosuchword" wb-notes+
  " 5 throw" wb-notes+
  wb-notes @ " 1,1" " CARET" attr drop ;
: wb-load ( -- )
  wb-file slurp dup 0if 2drop wb-first-notes ;then
  wb-notes @ -rot setval drop ;

| ---- A second window, by IUP's own functions -------------------------
: wb-close-second ( -- )  wb-second @ ?dup if IupDestroy drop  0 wb-second ! then ;
: wb-open-second
  wb-close-second
  0 IupMultiLine
  dup z" 240x80" z" SIZE" swap IupStoreAttribute drop
  dup z" YES" z" EXPAND" swap IupStoreAttribute drop
  dup wb-out @ z" VALUE" IupGetAttribute z" VALUE" swap IupStoreAttribute drop
  IupDialog dup wb-second !
  dup z" Output, kept" z" TITLE" swap IupStoreAttribute drop
  40 40 IupShowXY drop  gui-default ;

| ---- Files, help -----------------------------------------------------
: wb-pick
  file-open-dialog[ " YES" attr: MULTIPLEFILES ]fd popup
  dup getval rot drop  dup 0if 2drop " (no file chosen)" then wb-out!
  destroy gui-default ;
: wb-.keys ( -- )
  ." F6  run the caret's line       Shift-F6  run the selection" cr
  ." (in Notes or the Log: its caret's line or its selection)" cr
  ." Ctrl-F6  run the last line again" cr
  ." F8  keep the output in a window of its own" cr
  ." Ctrl-S  save the notes         F1  these keys" cr
  ." Without function keys: C-o 6 is F6, C-o s 6 Shift-F6, C-o c 6 Ctrl-F6," cr
  ." C-o e runs the line or the selection, C-o ? lists them all" ;
: wb-help  wb-catch wb-.keys wb-release wb-text wb-out!  gui-default ;

| ---- The window ------------------------------------------------------
: wb-keys ( handle -- handle )
  ['] wb-help z" K_F1" set-callback
  ['] wb-run-caret z" K_F6" set-callback
  ['] wb-run-selection z" K_sF6" set-callback
  ['] wb-run-again z" K_cF6" set-callback
  ['] wb-open-second z" K_F8" set-callback
  ['] wb-save z" K_cS" set-callback ;
| F6 and Shift-F6 of the Log
: wb-runs ( handle caret-xt selection-xt -- handle )
  >r z" K_F6" set-callback  r> z" K_sF6" set-callback ;

: wb-clear ( ... -- )  wb-depth dup 0 > if 0 do drop loop ;then drop ;
: wb-button ( parent a n xt -- parent )  >r button[ r> action ]w ;
: wb-buttons ( parent -- parent )
  " Files" ['] wb-pick wb-button
  " Clear stack" { { wb-clear wb-stack! gui-default } add-callback gui-default } wb-button
  " Print top" { { wb-catch dup . wb-release wb-text wb-out! wb-stack! gui-default } add-callback gui-default } wb-button
  " Keep" ['] wb-open-second wb-button
  " Help" ['] wb-help wb-button ;

: wb-build ( -- dialog )
  dialog[
    " (nothing run yet)" label[ expand-horizontal dup wb-last ! ]w
    " Output" label[ ]w
    editbox[ " 300x48" size expand  " What the last line printed" tip  wb-keys dup wb-out ! ]w
    " Notes" label[ ]w
    editbox[ " 300x64" size expand  " Lines to run" tip  wb-keys dup wb-notes ! ]w
    " Log" label[ ]w
    editbox[ " 300x48" size expand  " Every line run" tip  wb-keys
      ['] wb-log-caret ['] wb-log-selection wb-runs  dup wb-log ! ]w
    " stack (0)" label[ expand-horizontal dup wb-stack ! ]w
    hbox[ wb-buttons ]w
  ]d " Workbench" title
  { gui-close } z" CLOSE_CB" set-callback ;

: workbench ( -- )
  depth wb-d0 !  0 wb-second !
  wb-build wb-dlg !  wb-load wb-stack!
  wb-dlg @ 0 0 show-xy drop
  gui-main-loop
  wb-close-second  wb-dlg @ destroy ;
