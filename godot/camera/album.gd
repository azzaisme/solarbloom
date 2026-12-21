extends RefCounted
## The negatives, the album and Tide's pages have separate lifetimes.
## Garden autosaves contain only the little prints hanging on the walls.
const BEST=12
const SMALL=48
const BOOK=120
const MAX_JPEG=450000
var home:="user://memories"
var root:=""
var path:=""
var photos:=[]
var pages:=[]
var fault:=""
var cache:={}
var preview:={}
var last:=""

func open(slot:int):
	root=home.path_join("garden-%d"%slot if slot else "visits")
	path=root.path_join("album")
	photos.clear()
	pages.clear()
	cache.clear()
	preview.clear()
	fault=""
	last=""
	for dir in [root,root.path_join("originals"),path,root.path_join("sketchbook")]:
		if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))!=OK:
			fault="I can’t write in this folder."
			return
	# IDs include microseconds so pictures made in the same second sort
	# reliably. No mutable index file to lose if the power goes out.
	var present:={}
	for f in DirAccess.get_files_at(path):
		if not f.ends_with(".jpg"): continue
		var large:=f.ends_with("-large.jpg")
		var id:=f.trim_suffix("-large.jpg" if large else "-small.jpg")
		if id==f: continue
		if not present.has(id) or large:
			present[id]={"id":id,"large":large,"file":path.path_join(f)}
	photos=present.values()
	photos.sort_custom(func(a,b): return a.id>b.id)
	for f in DirAccess.get_files_at(root.path_join("sketchbook")):
		if not f.ends_with(".jpg"): continue
		var id:=f.get_basename()
		pages.append({"id":id,"large":false,"first":id.ends_with("-first"),"file":root.path_join("sketchbook").path_join(f)})
	pages.sort_custom(func(a,b): return a.id>b.id)

func issue()->String:
	var now:=Time.get_datetime_string_from_system().replace(":","").replace("T","-")
	return now+"-%08d"%(Time.get_ticks_usec()%100000000)

func write(where:String,bytes:PackedByteArray)->bool:
	if bytes.is_empty():
		fault="The camera didn’t finish the picture."
		return false
	var temp:=where+".part"
	var file:=FileAccess.open(temp,FileAccess.WRITE)
	if file:
		file.store_buffer(bytes)
		file.flush()
		var ok:=file.get_error()==OK and file.get_position()==bytes.size()
		file.close()
		if ok and DirAccess.rename_absolute(ProjectSettings.globalize_path(temp),ProjectSettings.globalize_path(where))==OK:
			fault=""
			return true
		DirAccess.remove_absolute(ProjectSettings.globalize_path(temp))
	fault="Couldn’t save the picture. Check the free space on this drive."
	return false

static func fit(img:Image,limit:int)->Image:
	var factor:=minf(1.,float(limit)/maxi(1,maxi(img.get_width(),img.get_height())))
	if factor>=1.: return img
	var result:=Image.create_from_data(img.get_width(),img.get_height(),false,img.get_format(),img.get_data())
	result.resize(maxi(1,roundi(img.get_width()*factor)),maxi(1,roundi(img.get_height()*factor)),Image.INTERPOLATE_LANCZOS)
	return result

func export_png(img:Image,id:String)->bool:
	last=root.path_join("originals").path_join("Solarbloom-"+id+".png")
	if write(last,img.save_png_to_buffer()): return true
	last=""
	return false

func best()->Array: return photos.filter(func(row): return row.large)

func read(row:Dictionary)->Image:
	if not FileAccess.file_exists(row.file): return null
	var img:=Image.new()
	if img.load_jpg_from_buffer(FileAccess.get_file_as_bytes(row.file))!=OK: return null
	return img

func thumbnail(row:Dictionary,big:=false)->Texture2D:
	if preview.has(row.id): return preview[row.id]
	if not big and cache.has(row.id): return cache[row.id]
	var img:=read(row)
	if not img: return null
	if big:
		preview.clear()
		preview[row.id]=ImageTexture.create_from_image(img)
		return preview[row.id]
	cache[row.id]=ImageTexture.create_from_image(fit(img,320))
	return cache[row.id]

func discard(row:Dictionary)->bool:
	var err:=DirAccess.remove_absolute(ProjectSettings.globalize_path(row.file))
	if err!=OK and FileAccess.file_exists(row.file):
		fault="I can’t remove this copy."
		return false
	photos.erase(row)
	pages.erase(row)
	cache.erase(row.id)
	preview.erase(row.id)
	return true

func keep(img:Image,id:String,large:bool,replace:Dictionary={})->bool:
	if photos.any(func(row):return row.id==id): return true
	var trade:=large and best().size()>=BEST
	if trade and (replace.is_empty() or not photos.has(replace) or not replace.large):
		fault="Choose which favourite to keep as a small copy."
		return false
	var dest:=path.path_join(id+("-large.jpg" if large else "-small.jpg"))
	var bytes:=fit(img,1920 if large else 640).save_jpg_to_buffer(.90 if large else .72)
	if not write(dest,bytes): return false
	if trade:
		var old:=read(replace)
		var smaller:=path.path_join(replace.id+"-small.jpg")
		if not old or not write(smaller,fit(old,640).save_jpg_to_buffer(.72)):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(dest))
			fault="Couldn’t shrink that favourite. The original is safe."
			return false
		if not discard(replace):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(dest))
			DirAccess.remove_absolute(ProjectSettings.globalize_path(smaller))
			return false
		photos.append({"id":replace.id,"file":smaller,"large":false})
	photos.append({"id":id,"file":dest,"large":large})
	photos.sort_custom(func(a,b): return a.id>b.id)
	var count:=0
	for p in photos.duplicate():
		if not p.large:
			count+=1
			if count>SMALL: discard(p)
	return true

func sketch(img:Image,id:String,first:bool)->bool:
	if pages.size()>=BOOK: return false
	var name_tag:=id+("-first" if first else "-pencil")
	var file:=root.path_join("sketchbook").path_join(name_tag+".jpg")
	var bytes:=fit(img,960).save_jpg_to_buffer(.937)
	if bytes.size()>MAX_JPEG: bytes=fit(img,768).save_jpg_to_buffer(.876)
	if bytes.size()>MAX_JPEG or not write(file,bytes): return false
	pages.push_front({"id":name_tag,"large":false,"first":first,"file":file})
	return true

func print_for_wall(row:Dictionary)->String:
	var image:=read(row)
	if not image: return ""
	for side in [160,132,106,84]:
		var src:=fit(image,side)
		var value:="data:image/jpeg;base64,"+Marshalls.raw_to_base64(src.save_jpg_to_buffer(.72))
		if value.length()<=16000: return value
	return ""

static func mount(canvas:MeshInstance3D,value:String):
	if not value.begins_with("data:image/jpeg;base64,") or value.length()>16000: return
	var src:=Image.new()
	if src.load_jpg_from_buffer(Marshalls.base64_to_raw(value.get_slice(",",1)))!=OK: return
	var mat:=StandardMaterial3D.new()
	src.generate_mipmaps()
	mat.albedo_texture=ImageTexture.create_from_image(src)
	mat.roughness=.947
	mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	var size:=Vector2(src.get_size())
	canvas.mesh.size=size*minf(.644/size.x,.416/size.y)
	canvas.material_override=mat
