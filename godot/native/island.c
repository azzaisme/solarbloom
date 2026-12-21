/*
 * A small Godot binding for the browser game's deterministic TypeScript simulation.
 * One isolated QuickJS context per save. No browser, files, shell or networking in
 * that context. Only the bundled game module is evaluated. Saves, player actions
 * and replies always cross the boundary as data.
 */
#include "gdextension_interface.h"
#include "quickjs.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    JSRuntime *runtime;
    JSContext *context;
    JSValue receive;
} Island;

#define API(F) \
    F(ClassdbConstructObject3, classdb_construct_object3) \
    F(ClassdbRegisterExtensionClass6, classdb_register_extension_class6) \
    F(ClassdbRegisterExtensionClassMethod, classdb_register_extension_class_method) \
    F(ClassdbUnregisterExtensionClass, classdb_unregister_extension_class) \
    F(ClassdbGetMethodBind, classdb_get_method_bind) \
    F(GlobalGetSingleton, global_get_singleton) \
    F(ObjectMethodBindPtrcall, object_method_bind_ptrcall) \
    F(ObjectSetInstance, object_set_instance) \
    F(GetVariantFromTypeConstructor, get_variant_from_type_constructor) \
    F(GetVariantToTypeConstructor, get_variant_to_type_constructor) \
    F(VariantGetPtrDestructor, variant_get_ptr_destructor) \
    F(VariantGetType, variant_get_type) \
    F(VariantNewNil, variant_new_nil) \
    F(StringNameNewWithLatin1Chars, string_name_new_with_latin1_chars) \
    F(StringNewWithUtf8Chars, string_new_with_utf8_chars) \
    F(StringToUtf8Chars, string_to_utf8_chars)

#define DECLARE(type, name) static GDExtensionInterface##type name;
API(DECLARE)
static GDExtensionClassLibraryPtr library;
static GDExtensionMethodBindPtr notification;
static GDExtensionVariantFromTypeConstructorFunc to_variant;
static GDExtensionTypeFromVariantConstructorFunc to_string;
static GDExtensionPtrDestructor free_name, free_string;
/* Godot 4.7 on 64-bit targets stores String and StringName in one pointer. */
static void *class_name, *base_name;

static GDExtensionObjectPtr create(void *data, GDExtensionBool notify) {
    (void)data;
    Island *game = calloc(1, sizeof(*game));
    if (!game) return NULL;
    game->runtime = JS_NewRuntime();
    if (!game->runtime) { free(game); return NULL; }
    JS_SetMemoryLimit(game->runtime, 384u * 1024 * 1024);
    JS_SetMaxStackSize(game->runtime, 768 * 1024);
    game->context = JS_NewContext(game->runtime);
    if (!game->context) { JS_FreeRuntime(game->runtime); free(game); return NULL; }
    game->receive = JS_UNDEFINED;
    GDExtensionObjectPtr obj = classdb_construct_object3(&base_name);
    object_set_instance(obj, &class_name, game);
    if (notify) {
        int64_t what = 0; /* Object.NOTIFICATION_POSTINITIALIZE */
        GDExtensionBool reversed = 0;
        GDExtensionConstTypePtr args[] = { &what, &reversed };
        object_method_bind_ptrcall(notification, obj, args, NULL);
    }
    return obj;
}

static void release(void *data, void *instance) {
    (void)data;
    Island *game = instance;
    JS_FreeValue(game->context, game->receive);
    JS_FreeContext(game->context);
    JS_FreeRuntime(game->runtime);
    free(game);
}

static JSValue dispatch(Island *game, int start, const char *text, size_t size) {
    JSContext *ctx = game->context;
    if (start) {
        if (!JS_IsUndefined(game->receive))
            return JS_ThrowInternalError(ctx, "Simulation already running");
        JSValue loaded = JS_Eval(ctx, text, size, "island.js", JS_EVAL_TYPE_GLOBAL);
        if (JS_IsException(loaded)) return loaded;
        JS_FreeValue(ctx, loaded);
        JSValue root = JS_GetGlobalObject(ctx);
        game->receive = JS_GetPropertyStr(ctx, root, "solarRequest");
        JS_FreeValue(ctx, root);
        if (!JS_IsFunction(ctx, game->receive))
            return JS_ThrowInternalError(ctx, "Missing island entry point");
        return JS_NewString(ctx, "ready");
    }
    if (!JS_IsFunction(ctx, game->receive))
        return JS_ThrowInternalError(ctx, "Simulation is not loaded");
    JSValue input = JS_NewStringLen(ctx, text, size);
    JSValue result = JS_Call(ctx, game->receive, JS_UNDEFINED, 1, &input);
    JS_FreeValue(ctx, input);
    return result;
}

static void exchange(void *start, void *instance, const GDExtensionConstVariantPtr *args,
                     GDExtensionInt count, GDExtensionVariantPtr result, GDExtensionCallError *error) {
    if (count != 1 || variant_get_type(args[0]) != GDEXTENSION_VARIANT_TYPE_STRING) {
        *error = (GDExtensionCallError){GDEXTENSION_CALL_ERROR_INVALID_ARGUMENT, 0, GDEXTENSION_VARIANT_TYPE_STRING};
        variant_new_nil(result);
        return;
    }
    error->error = GDEXTENSION_CALL_OK;
    void *input;
    to_string(&input, (GDExtensionVariantPtr)args[0]);
    GDExtensionInt size = string_to_utf8_chars(&input, NULL, 0);
    char *text = malloc((size_t)size + 1);
    if (!text) {
        free_string(&input);
        variant_new_nil(result);
        return;
    }
    string_to_utf8_chars(&input, text, size);
    text[size] = 0;
    free_string(&input);
    Island *game = instance;
    JSContext *ctx = game->context;
    JSValue value = dispatch(game, start != NULL, text, (size_t)size);
    free(text);
    if (JS_IsException(value)) {
        JSValue e = JS_GetException(ctx);
        JSValue stack = JS_GetPropertyStr(ctx, e, "stack");
        const char *msg = JS_ToCString(ctx, e);
        const char *trace = JS_ToCString(ctx, stack);
        fprintf(stderr, "Island simulation error: %s\n%s\n", msg ? msg : "", trace ? trace : "");
        JS_FreeCString(ctx, trace);
        JS_FreeCString(ctx, msg);
        JS_FreeValue(ctx, stack);
        JS_FreeValue(ctx, e);
        variant_new_nil(result);
        return;
    }
    const char *data = JS_ToCString(ctx, value);
    void *out;
    string_new_with_utf8_chars(&out, data ? data : "");
    to_variant(result, &out);
    free_string(&out);
    JS_FreeCString(ctx, data);
    JS_FreeValue(ctx, value);
}

static void method(const char *id, void *start) {
    void *name, *empty, *hint;
    string_name_new_with_latin1_chars(&name, id, 0);
    string_name_new_with_latin1_chars(&empty, "", 0);
    string_new_with_utf8_chars(&hint, "");
    GDExtensionPropertyInfo info = {
        .type = GDEXTENSION_VARIANT_TYPE_STRING, .name = &empty,
        .class_name = &empty, .hint_string = &hint, .usage = 6
    };
    /* Varargs forces the Variant path for both typed and dynamic GDScript calls. */
    GDExtensionClassMethodInfo m = {
        .name = &name, .method_userdata = start, .call_func = exchange,
        .method_flags = GDEXTENSION_METHOD_FLAG_NORMAL | GDEXTENSION_METHOD_FLAG_VARARG,
        .has_return_value = 1, .return_value_info = &info
    };
    classdb_register_extension_class_method(library, &class_name, &m);
    free_name(&name);
    free_name(&empty);
    free_string(&hint);
}

/* Editor scans have no game to simulate. Register only in a running game.
 * In particular, the first editor import can discover the library after the
 * editor has already built its class documentation. */
static GDExtensionBool editor(void) {
    void *engine, *hint;
    GDExtensionBool result = 0;
    string_name_new_with_latin1_chars(&engine, "Engine", 0);
    string_name_new_with_latin1_chars(&hint, "is_editor_hint", 0);
    GDExtensionMethodBindPtr fn = classdb_get_method_bind(&engine, &hint, 36873697);
    object_method_bind_ptrcall(fn, global_get_singleton(&engine), NULL, &result);
    free_name(&engine);
    free_name(&hint);
    return result;
}

static void initialize(void *data, GDExtensionInitializationLevel level) {
    (void)data;
    if (level != GDEXTENSION_INITIALIZATION_SCENE) return;
    free_name = variant_get_ptr_destructor(GDEXTENSION_VARIANT_TYPE_STRING_NAME);
    if (editor()) return;
    free_string = variant_get_ptr_destructor(GDEXTENSION_VARIANT_TYPE_STRING);
    to_variant = get_variant_from_type_constructor(GDEXTENSION_VARIANT_TYPE_STRING);
    to_string = get_variant_to_type_constructor(GDEXTENSION_VARIANT_TYPE_STRING);
    string_name_new_with_latin1_chars(&class_name, "SolarSimulation", 0);
    string_name_new_with_latin1_chars(&base_name, "RefCounted", 0);
    void *object, *method_name;
    string_name_new_with_latin1_chars(&object, "Object", 0);
    string_name_new_with_latin1_chars(&method_name, "notification", 0);
    notification = classdb_get_method_bind(&object, &method_name, 4023243586u);
    free_name(&method_name);
    free_name(&object);
    GDExtensionClassCreationInfo6 info = {
        .is_exposed = 1, .create_instance_func = create, .free_instance_func = release,
    };
    classdb_register_extension_class6(library, &class_name, &base_name, &info);
    method("load_island", &class_name);
    method("request", NULL);
}

static void deinitialize(void *data, GDExtensionInitializationLevel level) {
    (void)data;
    if (level != GDEXTENSION_INITIALIZATION_SCENE) return;
    if (!class_name) return;
    classdb_unregister_extension_class(library, &class_name);
    free_name(&class_name);
    free_name(&base_name);
    class_name = NULL;
}

#ifdef _WIN32
__declspec(dllexport)
#else
__attribute__((visibility("default")))
#endif
GDExtensionBool solar_init(GDExtensionInterfaceGetProcAddress get,
                            GDExtensionClassLibraryPtr lib, GDExtensionInitialization *init) {
#define BIND(type, name) if (!(name = (GDExtensionInterface##type)get(#name))) return 0;
    API(BIND)
    library = lib;
    init->minimum_initialization_level = GDEXTENSION_INITIALIZATION_SCENE;
    init->initialize = initialize;
    init->deinitialize = deinitialize;
    init->userdata = NULL;
    return 1;
}
