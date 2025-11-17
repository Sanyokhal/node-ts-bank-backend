class Helper {
    sanitaze(value: string | undefined, type: string) {
        let val_to_sanitaze: any = value;
        switch (type) {
            case 'number':
                val_to_sanitaze = parseInt(val_to_sanitaze);
                if (isNaN(val_to_sanitaze) || typeof val_to_sanitaze != 'number') {
                    val_to_sanitaze = null;
                }
                return val_to_sanitaze;
            case 'float':
                val_to_sanitaze = parseFloat(val_to_sanitaze);
                if (isNaN(val_to_sanitaze) || typeof val_to_sanitaze != 'number') {
                    val_to_sanitaze = null;
                }
                return val_to_sanitaze;
            case 'string':
                if (val_to_sanitaze == null) {
                    val_to_sanitaze = ''
                }
                val_to_sanitaze = val_to_sanitaze.toString()
                val_to_sanitaze = val_to_sanitaze.trim();

                if (typeof val_to_sanitaze != 'string') {
                    val_to_sanitaze = null;
                }
                return val_to_sanitaze;
            case 'bool':
                if (typeof val_to_sanitaze != "boolean") {
                    val_to_sanitaze = false;
                }
                return val_to_sanitaze;
            default:
                return null;
        }
    }
}

export default Helper;