extends RefCounted
## JSON written exactly as JavaScript's JSON.stringify writes it, for the
## conformance transcripts. The goldens are compared BYTE FOR BYTE
## (conformance/README.md, "Transcript protocol"), and Godot's own
## JSON.stringify differs from JavaScript's in three ways that would fail
## every golden on a cosmetic difference:
##
##   - it prints a whole float as 3.0 (JavaScript: 3);
##   - it sorts keys unless told not to (the protocol fixes the order);
##   - its escaping of control characters is not JavaScript's.
##
## So: keys in the dictionary's own (insertion) order, no spaces, non-ASCII
## written as itself, and numbers as JavaScript prints them. Test-side only;
## the runtime never needs to write JSON.


static func stringify(value: Variant) -> String:
	if value == null:
		return "null"
	if value is bool:
		return "true" if value else "false"
	if value is int:
		return str(value)
	if value is float:
		return number(value)
	if value is String or value is StringName:
		return quote(str(value))
	if value is Array:
		var parts: PackedStringArray = []
		for item: Variant in value:
			parts.append(stringify(item))
		return "[" + ",".join(parts) + "]"
	if value is Dictionary:
		var fields: PackedStringArray = []
		var d: Dictionary = value
		for key: Variant in d.keys():
			fields.append(quote(str(key)) + ":" + stringify(d[key]))
		return "{" + ",".join(fields) + "}"
	return quote(str(value))


## A number as JavaScript prints it: whole values without a fraction, others
## in the fewest digits that read back as the same double. (Exponent forms,
## below 1e-6 or from 1e21, are not needed by any story and are written in
## fixed notation; the runtime keeps a story's whole numbers as ints.)
static func number(f: float) -> String:
	if is_nan(f) or is_inf(f):
		return "null"
	if f == floorf(f) and absf(f) < 1e21:
		if f == 0.0:
			return "0"
		return String.num(f, 0)
	for digits: int in range(1, 18):
		var text: String = String.num(f, digits)
		if text.to_float() == f:
			return text
	return String.num(f, 17)


## A string as JSON.stringify quotes it: \" \\ \b \f \n \r \t, other
## control characters as \u00XX (lowercase hex), everything else as itself.
static func quote(s: String) -> String:
	var out: String = "\""
	for k: int in s.length():
		var c: int = s.unicode_at(k)
		match c:
			0x22:
				out += "\\\""
			0x5C:
				out += "\\\\"
			0x08:
				out += "\\b"
			0x0C:
				out += "\\f"
			0x0A:
				out += "\\n"
			0x0D:
				out += "\\r"
			0x09:
				out += "\\t"
			_:
				if c < 0x20:
					out += "\\u%04x" % c
				else:
					out += String.chr(c)
	return out + "\""
