<?php
global $runnerTableSettings;
$runnerTableSettings['newssubcategory'] = array(
	'name' => 'newssubcategory',
	'shortName' => 'newssubcategory',
	'pagesByType' => array(
		'list' => array( 
			'list' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'list' => 'list',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'list' => 'list',
		'search' => 'search' 
	),
	'usersOwnerIdField' => 'id',
	'detailsBadgeColor' => '000000',
	'pageSizeSelectorRecords' => array( 
		'10',
		'20',
		'30',
		'50',
		'100',
		'500',
		'-1' 
	),
	'pageSizeSelectorGroups' => array( 
		'1',
		'3',
		'5',
		'10',
		'50',
		'100',
		'-1' 
	),
	'warnLeavingEdit' => true,
	'sql' => 'select
SubcategoryID,
SubcategoryName,
Category
FROM newssubcategory',
	'keyFields' => array( 
		'SubcategoryID' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'SubcategoryID' => array(
			'name' => 'SubcategoryID',
			'goodName' => 'SubcategoryID',
			'strField' => 'SubcategoryID',
			'index' => 1,
			'type' => 3,
			'autoinc' => true,
			'sqlExpression' => 'SubcategoryID',
			'viewFormats' => array(
				'view' => array(
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'fileShowIcon' => false,
					'videoWidth' => 0,
					'videoHeight' => 0,
					'videoRewindEnabled' => false 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					'required' => true,
					'validateAs' => 'Number',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textHTML5Input' => '0',
					'textareaHeight' => 250,
					'lookupType' => 0,
					'lookupTableConnection' => 'Tables',
					'fileResizeSize' => 0,
					'fileThumbnailPrefix' => '',
					'fileThumbnailSize' => 0,
					'fileMaxNumber' => 1,
					'timeConvention' => 1 
				) 
			),
			'defaultSearchOption' => 'Contains',
			'allSearchOptionsSelected' => true,
			'filterFormat' => array(
				'format' => 'Values list',
				'filterTotals' => 1 
			),
			'tableName' => 'newssubcategory' 
		),
		'SubcategoryName' => array(
			'name' => 'SubcategoryName',
			'goodName' => 'SubcategoryName',
			'strField' => 'SubcategoryName',
			'index' => 2,
			'sqlExpression' => 'SubcategoryName',
			'viewFormats' => array(
				'view' => array(
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'fileShowIcon' => false,
					'videoWidth' => 0,
					'videoHeight' => 0,
					'videoRewindEnabled' => false 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textboxMaxLenth' => 30,
					'textHTML5Input' => '0',
					'textareaHeight' => 250,
					'lookupType' => 0,
					'lookupTableConnection' => 'Tables',
					'fileResizeSize' => 0,
					'fileThumbnailPrefix' => '',
					'fileThumbnailSize' => 0,
					'fileMaxNumber' => 1,
					'timeConvention' => 1 
				) 
			),
			'defaultSearchOption' => 'Contains',
			'allSearchOptionsSelected' => true,
			'filterFormat' => array(
				'format' => 'Values list',
				'filterTotals' => 1 
			),
			'tableName' => 'newssubcategory' 
		),
		'Category' => array(
			'name' => 'Category',
			'goodName' => 'Category',
			'strField' => 'Category',
			'index' => 3,
			'sqlExpression' => 'Category',
			'viewFormats' => array(
				'view' => array(
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'fileShowIcon' => false,
					'videoWidth' => 0,
					'videoHeight' => 0,
					'videoRewindEnabled' => false 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					'format' => 'Lookup wizard',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textboxMaxLenth' => 30,
					'textHTML5Input' => '0',
					'textareaHeight' => 250,
					'lookupType' => 2,
					'lookupTable' => 'newscategory',
					'lookupTableConnection' => 'Tables',
					'lookupLinkField' => 'CategoryName',
					'lookupDisplayField' => 'CategoryName',
					'fileResizeSize' => 0,
					'fileThumbnailPrefix' => '',
					'fileThumbnailSize' => 0,
					'fileMaxNumber' => 1,
					'timeConvention' => 1 
				) 
			),
			'defaultSearchOption' => 'Contains',
			'allSearchOptionsSelected' => true,
			'filterFormat' => array(
				'format' => 'Values list',
				'filterTotals' => 1 
			),
			'tableName' => 'newssubcategory' 
		) 
	),
	'masterTables' => array( 
		array(
			'table' => 'newscategory',
			'detailsKeys' => array( 
				'Category' 
			),
			'masterKeys' => array( 
				'CategoryName' 
			) 
		) 
	),
	'query' => array(
		'sql' => 'select
SubcategoryID,
SubcategoryName,
Category
FROM newssubcategory',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'SubcategoryID',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'SubcategoryID',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'SubcategoryID' 
			),
			array(
				'sql' => 'SubcategoryName',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'SubcategoryName',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'SubcategoryName' 
			),
			array(
				'sql' => 'Category',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'Category',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'Category' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'newssubcategory',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'newssubcategory',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						 
					),
					'name' => 'newssubcategory' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'select',
		'fieldListSql' => 'SubcategoryID,
SubcategoryName,
Category',
		'fromListSql' => 'FROM newssubcategory',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'newssubcategory',
	'originalPagesByType' => array(
		'list' => array( 
			'list' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'list' => 'list',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'list' => 'list',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => '',
		'searchableFields' => array( 
			'SubcategoryID',
			'SubcategoryName',
			'Category' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => false,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => true,
		'googleLikeSearchFields' => array( 
			'SubcategoryID',
			'SubcategoryName',
			'Category' 
		) 
	),
	'connId' => 'Tables',
	'sortByFields' => array(
		'sortOrder' => array( 
			 
		) 
	),
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['newssubcategory'] = array(
	'tableCaption' => 'Subcategory',
	'fieldLabels' => array(
		'SubcategoryID' => 'SubcategoryID',
		'SubcategoryName' => 'Subcategory Name',
		'Category' => 'Category' 
	),
	'fieldTooltips' => array(
		'SubcategoryID' => '',
		'SubcategoryName' => '',
		'Category' => '' 
	),
	'fieldPlaceholders' => array(
		'SubcategoryID' => '',
		'SubcategoryName' => '',
		'Category' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>