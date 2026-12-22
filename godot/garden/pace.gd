extends Node
## Keeps the game smooth by choosing how large a picture the graphics chip
## draws before it is rebuilt at the size of the window. A strong chip draws
## every pixel. A small one draws fewer, and leaves, petals and stone keep
## their edges because each picture builds on the last.
const STEPS:=[1.,.88,.77,.67,.59]
# Longest a picture may take before the next step down, in thousandths of a
# second, and how short it has to be before a step back up.
const SLOW:=30.
const EASY:=15.
var step:=2
var fixed:=-1
var lite:=false
var waited:=0.
var spent:=0.
var pictures:=0
var late:=0
var early:=0
var before:=-1.
var barred:=0.
signal settled(step:int)

# The better way to rebuild a smaller picture learns from the pictures before
# it, and keeps leaves calm as they move. It also needs a second recipe for
# every surface, which takes about 1.6 GB. A computer with little memory gets
# its edges smoothed one picture at a time instead.
static var roomy:bool=not "--thrifty" in OS.get_cmdline_user_args() and (OS.get_memory_info().physical<=0 or OS.get_memory_info().physical>12*(1<<30))
static func smooth(view:Viewport,scale:float):
	view.msaa_3d=Viewport.MSAA_DISABLED
	view.scaling_3d_mode=Viewport.SCALING_3D_MODE_FSR2 if roomy else Viewport.SCALING_3D_MODE_FSR if scale<1. else Viewport.SCALING_3D_MODE_BILINEAR
	view.screen_space_aa=Viewport.SCREEN_SPACE_AA_DISABLED if roomy else Viewport.SCREEN_SPACE_AA_SMAA
	view.scaling_3d_scale=scale

func _ready():
	RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(),true)
	apply()

func apply():
	var view:=get_viewport()
	var scale:float=STEPS[fixed if fixed>=0 else step]
	if lite: scale=minf(scale,.59)
	smooth(view,scale)
	view.fsr_sharpness=.35
	# Fine detail that is smaller than one drawn pixel is left out.
	view.mesh_lod_threshold=(2. if lite else 1.2)/scale
	waited=0.
	spent=0.
	pictures=0

# Called for every picture while the garden is open and nothing is loading.
func watch(dt:float):
	if fixed>=0 or lite: return
	waited+=dt
	barred-=dt
	if waited<.7: return
	spent+=RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid())
	pictures+=1
	if waited<2.7: return
	var each:=spent/pictures
	waited=.7
	spent=0.
	pictures=0
	if before>0.:
		# A step down has to earn its place. If the chip was busy with
		# something else, the sharper picture comes back.
		var gained:=1.-each/before
		before=-1.
		if gained<.05:
			barred=90.
			move(-1)
			return
	late=late+1 if each>SLOW else 0
	early=early+1 if each<EASY else 0
	if late>=2 and step<STEPS.size()-1 and barred<=0.:
		before=each
		move(1)
	elif early>=6 and step>0:
		move(-1)

func move(by:int):
	step=clampi(step+by,0,STEPS.size()-1)
	late=0
	early=0
	apply()
	settled.emit(step)
