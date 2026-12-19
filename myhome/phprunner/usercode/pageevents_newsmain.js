
Runner.pages.PageSettings.addPageEvent( 
	"newsmain", 
	"list", 
	"afterPageReady", 
	function(pageObj, proxy, pageid, inlineRow, inlineObject, row ) {
		$("[data-itemid='mobile_toogle'] button").click(function(){

	$("body").toggleClass("mobile_toogle");
});
if($(".r-fluid .r-record-body").length >=5){
	$(".r-grid").prepend('<div data-vcolumns="1" class="r-fluid mainfluid r-grid-vertical bs-grid-vertical" data-location="grid" data-makeup="topbar"></div>');
	$(".mainfluid").append( $(".r-fluid .r-record-body").slice(0,5)); 
	$(".r-fluid").css("display","flex");
}
$(".r-record-body").click(function(){
	 var link=document.createElement("a");
	 link.href = Runner.pages.getUrl("newsmain","view") + "?editid1="+$(this).data("dbid");
	 link.click();
});
});


Runner.pages.PageSettings.addPageEvent( 
	"newsmain", 
	"view", 
	"afterPageReady", 
	function(pageObj, proxy, pageid, inlineRow, inlineObject, row ) {
		$(".tellabout").click(function () {
    Runner.pages.PageManager.openPage(
        {
            tName: "newsreplyfriend",
            modal: true, pageType: Runner.pages.constants.PAGE_ADD, baseParams: { editType: Runner.pages.constants.ADD_POPUP, table: "newsreplyfriend" }
        });
	return false;
});
});







