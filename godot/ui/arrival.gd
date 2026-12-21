extends Control
## Drawn while the real garden is being prepared. No timer or loading gate.
const FACE=preload("res://ui/fonts/fredoka.ttf")
const BODY=preload("res://ui/fonts/nunito.ttf")
const ICON=preload("res://ui/mark.svg")
var label:="Walking the old paths"
var stage:=.0

func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	z_index=140
	mouse_filter=Control.MOUSE_FILTER_IGNORE

func _draw():
	draw_rect(Rect2(Vector2.ZERO,size),Color("183731"))
	var c:=size*.5
	draw_texture_rect(ICON,Rect2(c.x-76,c.y-154,152,152),false)
	draw_string(FACE,Vector2(0,c.y+57),"Fountain Garden",HORIZONTAL_ALIGNMENT_CENTER,size.x,46,Color("fff2cb"))
	draw_string(BODY,Vector2(0,c.y+104),label,HORIZONTAL_ALIGNMENT_CENTER,size.x,21,Color("d2e4b6"))
	draw_line(c+Vector2(-128,138),c+Vector2(128,138),Color("476957"),5.)
	draw_line(c+Vector2(-128,138),c+Vector2(-128+stage*256.,138),Color("ffcd72"),5.)
