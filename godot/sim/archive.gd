extends RefCounted
## The simulation owns the plain JSON. A slot is a sequence of complete,
## self-contained records with a small preview, never an in-place rewrite.
const VERSION=1
const MAGIC="SOLAR1"
var folder:="user://gardens"
var fault:=""
var recovered:=false

func path(slot:int)->String:
	return folder.path_join("garden-%d.sav"%slot)

func read(record:String,preview_only:=false)->Dictionary:
	if not FileAccess.file_exists(record): return {}
	var file:=FileAccess.open(record,FileAccess.READ)
	if not file: return {}
	if file.get_line()!=MAGIC: return {}
	var meta=JSON.parse_string(file.get_line())
	if not meta is Dictionary or not meta.has("size") or not meta.has("header"): return {}
	if not meta.header is Dictionary or not meta.has("check"): return {}
	if file.get_length()-file.get_position()!=int(meta.size): return {}
	if preview_only: return meta
	var text:=file.get_buffer(int(meta.size)).get_string_from_utf8()
	if text.sha256_text()!=meta.check: return {}
	if meta.get("snowfield",false):
		var cut:=text.rfind("\n")
		if cut<1: return {}
		var field=JSON.parse_string(text.substr(cut+1))
		if not field is Dictionary: return {}
		meta.field=field
		text=text.left(cut)
	meta.text=text
	return meta

func preview(slot:int)->Dictionary:
	for ext in ["",".prev",".writing"]:
		var entry:=read(path(slot)+ext,true)
		if not entry.is_empty():
			entry.header.backup=ext!=""
			return entry.header
	if FileAccess.file_exists(path(slot)) or FileAccess.file_exists(path(slot)+".prev"): return {"damaged":true}
	return {}

func reopen(slot:int,link)->Dictionary:
	recovered=false
	for ext in ["",".prev",".writing"]:
		var entry:=read(path(slot)+ext)
		if entry.is_empty(): continue
		var result:Dictionary=link.call_sim({"op":"load","save":entry.text})
		if not result.has("error"):
			if entry.has("field"): result.snowfield=entry.field
			recovered=ext!=""
			return result
	return {"error":"That garden could not be opened. Its files have been kept."}

func move_file(a:String,b:String)->bool:
	return DirAccess.rename_absolute(ProjectSettings.globalize_path(a),ProjectSettings.globalize_path(b))==OK

func write(slot:int,record:Dictionary)->bool:
	fault="The garden could not be saved. Check the free space on this drive."
	if slot<1 or slot>3 or not record.has("text") or not record.has("header"): return false
	if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))!=OK: return false
	var text:String=record.text
	var winter:bool=not record.get("snowfield",{}).is_empty()
	if winter: text+="\n"+JSON.stringify(record.snowfield)
	var path_to:=path(slot)
	var temp:=path_to+".writing"
	var backup:=path_to+".prev"
	var file:=FileAccess.open(temp,FileAccess.WRITE)
	if not file: return false
	var bytes:=text.to_utf8_buffer()
	var meta:={"version":VERSION,"size":bytes.size(),"check":text.sha256_text(),"header":record.header,"snowfield":winter}
	file.store_line(MAGIC)
	file.store_line(JSON.stringify(meta))
	file.store_buffer(bytes)
	file.flush()
	var ok:=file.get_error()==OK
	file.close()
	if not ok or read(temp).is_empty(): return false
	if FileAccess.file_exists(path_to):
		# A recovery must never move an unreadable copy on top of the good backup.
		var dest:=backup if not read(path_to).is_empty() and not recovered else path_to+".damaged-"+str(int(Time.get_unix_time_from_system()))
		if not move_file(path_to,dest): return false
	if not move_file(temp,path_to):
		if FileAccess.file_exists(backup): move_file(backup,path_to)
		return false
	recovered=false
	fault=""
	return true

func put_away(slot:int)->bool:
	# Starting over moves the old files out of the way; no save is erased.
	var label:=".kept-"+str(int(Time.get_unix_time_from_system()))
	var archive:=path(slot)+label
	var pictures:=folder.get_base_dir().path_join("memories/garden-%d"%slot)
	if DirAccess.dir_exists_absolute(ProjectSettings.globalize_path(pictures)) and not move_file(pictures,pictures+label): return false
	for ext in [".prev",".writing",""]:
		var source:String=path(slot)+ext
		if FileAccess.file_exists(source) and not move_file(source,archive+ext): return false
	return true
