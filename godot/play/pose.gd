extends RefCounted
## Rigid articulation layered over the authored clips. Work in body space so
## hand targets still line up while walking, tipping or standing on a boat.
const Hero=preload("res://play/hero.gd")
var hero:Hero
var rig:Skeleton3D
var bones:={}
var plain:={}
var into:Transform3D
var back:Transform3D

func bind(actor:Hero):
	hero=actor
	rig=actor.body.find_child("*Skeleton*",true,false) as Skeleton3D
	if not rig: rig=actor.body.find_children("*","Skeleton3D",true,false)[0]
	for i in rig.get_bone_count(): bones[rig.get_bone_name(i)]=i
	into=hero.body.global_transform.affine_inverse()*rig.global_transform
	back=into.affine_inverse()

func reset():
	for index in plain: rig.set_bone_pose_rotation(index,plain[index])
	plain.clear()

func point(bone:String)->Vector3:
	return into*rig.get_bone_global_pose(bones[bone]).origin

func turn(bone:String,q:Quaternion):
	var id:int=bones[bone]
	if not plain.has(id): plain[id]=rig.get_bone_pose_rotation(id)
	var local:=rig.get_bone_global_pose(id)
	var delta:=back.basis*Basis(q)*into.basis
	local.basis=delta*local.basis
	rig.set_bone_global_pose(id,local)

func look(yaw:float,pitch:float,roll:float):
	turn("Head",Quaternion.from_euler(Vector3(pitch,yaw,roll)))

func lean(pitch:float,yaw:=.0,roll:=.0):
	turn("Spine",Quaternion.from_euler(Vector3(pitch,yaw,roll)))

func reach(left:bool,target:Vector3,weight:=1.):
	if weight<=.0001: return
	var side:="Left" if left else "Right"
	var arm:=side+"Arm"
	var lower:=side+"ForeArm"
	var hand:=side+"Hand"
	var shoulder:=point(arm)
	var elbow:=point(lower)
	var palm:=point(hand)
	var end:=palm.lerp(target,clampf(weight,0.,1.))-shoulder
	var a:=elbow.distance_to(shoulder)
	var b:=elbow.distance_to(palm)
	var length:=clampf(end.length(),absf(a-b)+.001,a+b-.0001)
	var dir:=end.normalized()
	var pole:=Vector3(.72 if left else -.72,-1.,-.84)
	var side_axis:=(pole-dir*dir.dot(pole)).normalized()
	var along:=(a*a+length*length-b*b)/(2.*length)
	var up:=sqrt(maxf(.0,a*a-along*along))
	var segment:=dir*along+side_axis*up
	turn(arm,Quaternion((elbow-shoulder).normalized(),segment.normalized()))
	turn(lower,Quaternion((point(hand)-point(lower)).normalized(),(dir*length-segment).normalized()))
