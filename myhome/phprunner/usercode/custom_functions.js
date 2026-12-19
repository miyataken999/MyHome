$(document).ready(function(){
var originalCreateMasonry = Runner.viewControls.ViewImageField.prototype.createMasonry;
Runner.viewControls.ViewImageField.prototype.createMasonry = function($img, cssPrefix, images) {
	if(this.table === "newsmain" && this.pageType === "view")
		images = [images.shift()];
   originalCreateMasonry.call(this,$img, cssPrefix, images);
}
});