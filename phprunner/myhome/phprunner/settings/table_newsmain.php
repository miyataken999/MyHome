<?php
global $runnerTableSettings;
$runnerTableSettings['newsmain'] = array(
	'name' => 'newsmain',
	'shortName' => 'newsmain',
	'pagesByType' => array(
		'list' => array( 
			'list' 
		),
		'search' => array( 
			'search' 
		),
		'view' => array( 
			'view' 
		) 
	),
	'pageTypes' => array(
		'list' => 'list',
		'search' => 'search',
		'view' => 'view' 
	),
	'defaultPages' => array(
		'list' => 'list',
		'search' => 'search',
		'view' => 'view' 
	),
	'usersOwnerIdField' => 'id',
	'pageSizeRecords' => 100,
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
	'orderInfo' => array( 
		array(
			'index' => 3,
			'dir' => 'DESC',
			'field' => 'Posted' 
		) 
	),
	'sql' => 'select
id,
Title,
Posted,
Category,
Subcategory,
SmallDescription,
FullDescription,
news_image
FROM newsmain
ORDER BY Posted DESC',
	'keyFields' => array( 
		'id' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'id' => array(
			'name' => 'id',
			'goodName' => 'id',
			'strField' => 'id',
			'index' => 1,
			'type' => 3,
			'autoinc' => true,
			'sqlExpression' => 'id',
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
			'tableName' => 'newsmain' 
		),
		'Title' => array(
			'name' => 'Title',
			'goodName' => 'Title',
			'strField' => 'Title',
			'index' => 2,
			'sqlExpression' => 'Title',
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
				),
				'list' => array(
					'format' => 'Custom',
					'pageType' => 'list',
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'customExpression' => '$value = "<A href=\'newsmain_view.php?editid1=".$data["id"]."\'>".$value."</a>";',
					'fileShowIcon' => false,
					'videoWidth' => 0,
					'videoHeight' => 0,
					'videoRewindEnabled' => false 
				),
				'print' => array(
					'format' => 'Custom',
					'pageType' => 'print',
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'customExpression' => '$value = "<A href=\'newsmain_view.php?editid1=".$data["id"]."\'>".$value."</a>";',
					'fileShowIcon' => false,
					'videoWidth' => 0,
					'videoHeight' => 0,
					'videoRewindEnabled' => false 
				),
				'export' => array(
					'format' => 'Custom',
					'pageType' => 'export',
					'imageWidth' => 0,
					'imageHeight' => 0,
					'imageThumbWidth' => 72,
					'imageThumbHeight' => 72,
					'customExpression' => '$value = "<A href=\'newsmain_view.php?editid1=".$data["id"]."\'>".$value."</a>";',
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
					'textboxMaxLenth' => 250,
					'textHTML5Input' => '0',
					'textareaHeight' => 250,
					'lookupType' => 0,
					'lookupTableConnection' => 'Tables',
					'fileResizeSize' => 0,
					'fileThumbnailPrefix' => '',
					'fileThumbnailSize' => 0,
					'fileMaxNumber' => 1,
					'timeConvention' => 1 
				),
				'add' => array(
					'pageType' => 'add',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textboxMaxLenth' => 250,
					'textHTML5Input' => '0',
					'textareaHeight' => 250,
					'lookupType' => 0,
					'lookupTableConnection' => 'Tables',
					'fileResizeSize' => 0,
					'fileThumbnailPrefix' => '',
					'fileThumbnailSize' => 0,
					'fileMaxNumber' => 1,
					'timeConvention' => 1 
				),
				'search' => array(
					'pageType' => 'search',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textboxMaxLenth' => 250,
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
			'separateEditViewFormats' => true,
			'defaultSearchOption' => 'Contains',
			'allSearchOptionsSelected' => true,
			'filterFormat' => array(
				'format' => 'Values list',
				'filterTotals' => 1 
			),
			'tableName' => 'newsmain' 
		),
		'Posted' => array(
			'name' => 'Posted',
			'goodName' => 'Posted',
			'strField' => 'Posted',
			'index' => 3,
			'type' => 135,
			'sqlExpression' => 'Posted',
			'viewFormats' => array(
				'view' => array(
					'format' => 'Long Date',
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
					'format' => 'Date',
					'required' => true,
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
					'dateEditType' => 13,
					'timeConvention' => 1 
				) 
			),
			'defaultSearchOption' => 'Contains',
			'allSearchOptionsSelected' => true,
			'filterFormat' => array(
				'format' => 'Values list',
				'filterTotals' => 1 
			),
			'tableName' => 'newsmain' 
		),
		'Category' => array(
			'name' => 'Category',
			'goodName' => 'Category',
			'strField' => 'Category',
			'index' => 4,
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
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxSize' => 0,
					'textboxMaxLenth' => 50,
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
			'tableName' => 'newsmain' 
		),
		'Subcategory' => array(
			'name' => 'Subcategory',
			'goodName' => 'Subcategory',
			'strField' => 'Subcategory',
			'index' => 5,
			'sqlExpression' => 'Subcategory',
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
					'textboxMaxLenth' => 50,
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
			'tableName' => 'newsmain' 
		),
		'SmallDescription' => array(
			'name' => 'SmallDescription',
			'goodName' => 'SmallDescription',
			'strField' => 'SmallDescription',
			'index' => 6,
			'sqlExpression' => 'SmallDescription',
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
					'textboxMaxLenth' => 250,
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
			'tableName' => 'newsmain' 
		),
		'FullDescription' => array(
			'name' => 'FullDescription',
			'goodName' => 'FullDescription',
			'strField' => 'FullDescription',
			'index' => 7,
			'type' => 201,
			'sqlExpression' => 'FullDescription',
			'viewFormats' => array(
				'view' => array(
					'format' => 'HTML',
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
					'format' => 'Text area',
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
			'tableName' => 'newsmain' 
		),
		'news_image' => array(
			'name' => 'news_image',
			'goodName' => 'news_image',
			'strField' => 'news_image',
			'sourceSingle' => 'news_image',
			'index' => 8,
			'sqlExpression' => 'news_image',
			'viewFormats' => array(
				'view' => array(
					'format' => 'File-based Image',
					'customExpression' => '$img = my_json_decode($data["news_image"]);  
$value = "<span style=\'background-image:url(".$img[0]["name"].")\' class=\'list_image\'></span>";',
					'videoRewindEnabled' => false,
					'numberFractionalDigits' => 0 
				),
				'list' => array(
					'format' => 'Custom',
					'pageType' => 'list',
					'customExpression' => '$img = my_json_decode($data["news_image"]);  
$value = "<span style=\'background-image:url(".$img[0]["name"].")\' class=\'list_image\'></span>";',
					'videoRewindEnabled' => false,
					'numberFractionalDigits' => 0 
				),
				'print' => array(
					'format' => 'Custom',
					'pageType' => 'print',
					'customExpression' => '$img = my_json_decode($data["news_image"]);  
$value = "<span style=\'background-image:url(".$img[0]["name"].")\' class=\'list_image\'></span>";',
					'videoRewindEnabled' => false,
					'numberFractionalDigits' => 0 
				),
				'export' => array(
					'format' => 'Custom',
					'pageType' => 'export',
					'customExpression' => '$img = my_json_decode($data["news_image"]);  
$value = "<span style=\'background-image:url(".$img[0]["name"].")\' class=\'list_image\'></span>";',
					'videoRewindEnabled' => false,
					'numberFractionalDigits' => 0 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					'format' => 'Document upload',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxMaxLenth' => 500,
					'textHTML5Input' => '0',
					'lookupTableConnection' => 'Tables',
					'fileMaxNumber' => 1,
					'fileThumbnailField' => 'th',
					'timeConvention' => 1 
				),
				'add' => array(
					'format' => 'Document upload',
					'pageType' => 'add',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxMaxLenth' => 500,
					'textHTML5Input' => '0',
					'lookupTableConnection' => 'Tables',
					'fileMaxNumber' => 1,
					'fileThumbnailField' => 'th',
					'timeConvention' => 1 
				),
				'search' => array(
					'format' => 'Document upload',
					'pageType' => 'search',
					'validateRegexMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'denyDuplicateMessage' => array(
						'text' => '',
						'type' => 0 
					),
					'textboxMaxLenth' => 500,
					'textHTML5Input' => '0',
					'lookupTableConnection' => 'Tables',
					'fileMaxNumber' => 1,
					'fileThumbnailField' => 'th',
					'timeConvention' => 1 
				) 
			),
			'separateEditViewFormats' => true,
			'defaultSearchOption' => 'Contains',
			'filterFormat' => array(
				'format' => 'Values list' 
			),
			'tableName' => 'newsmain' 
		) 
	),
	'query' => array(
		'sql' => 'select
id,
Title,
Posted,
Category,
Subcategory,
SmallDescription,
FullDescription,
news_image
FROM newsmain
ORDER BY Posted DESC',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'id',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'id' 
			),
			array(
				'sql' => 'Title',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'Title',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'Title' 
			),
			array(
				'sql' => 'Posted',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'Posted',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'Posted' 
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
			),
			array(
				'sql' => 'Subcategory',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'Subcategory',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'Subcategory' 
			),
			array(
				'sql' => 'SmallDescription',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'SmallDescription',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'SmallDescription' 
			),
			array(
				'sql' => 'FullDescription',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'FullDescription',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'FullDescription' 
			),
			array(
				'sql' => 'news_image',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => 'news_image',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'encrypted' => false,
				'columnName' => 'news_image' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'newsmain',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'newsmain',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						 
					),
					'name' => 'newsmain' 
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
			array(
				'sql' => 'Posted DESC',
				'parsed' => true,
				'type' => 'OrderByListItem',
				'column' => array(
					'sql' => 'Posted',
					'parsed' => true,
					'type' => 'NonParsedEntity' 
				),
				'asc' => false,
				'columnNumber' => 3 
			) 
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
				'orderByIndex' => 0,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'select',
		'fieldListSql' => 'id,
Title,
Posted,
Category,
Subcategory,
SmallDescription,
FullDescription,
news_image',
		'fromListSql' => 'FROM newsmain',
		'orderBySql' => 'ORDER BY Posted DESC',
		'tailSql' => '' 
	),
	'hasEvents' => true,
	'hasJsEvents' => true,
	'originalTable' => 'newsmain',
	'originalPagesByType' => array(
		'list' => array( 
			'list' 
		),
		'search' => array( 
			'search' 
		),
		'view' => array( 
			'view' 
		) 
	),
	'originalPageTypes' => array(
		'list' => 'list',
		'search' => 'search',
		'view' => 'view' 
	),
	'originalDefaultPages' => array(
		'list' => 'list',
		'search' => 'search',
		'view' => 'view' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => '',
		'searchableFields' => array( 
			'id',
			'Title',
			'Posted',
			'Category',
			'Subcategory',
			'SmallDescription',
			'FullDescription',
			'news_image' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => false,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => true,
		'googleLikeSearchFields' => array( 
			'id',
			'Title',
			'Posted',
			'Category',
			'Subcategory',
			'SmallDescription',
			'FullDescription',
			'news_image' 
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
	$runnerTableLabels['newsmain'] = array(
	'tableCaption' => 'main',
	'fieldLabels' => array(
		'id' => 'id',
		'Title' => 'Title',
		'Posted' => 'Posted',
		'Category' => 'Category',
		'Subcategory' => 'Subcategory',
		'SmallDescription' => 'Description',
		'FullDescription' => 'Full Description',
		'news_image' => 'News Image' 
	),
	'fieldTooltips' => array(
		'id' => '',
		'Title' => '',
		'Posted' => '',
		'Category' => '',
		'Subcategory' => '',
		'SmallDescription' => '',
		'FullDescription' => '',
		'news_image' => '' 
	),
	'fieldPlaceholders' => array(
		'id' => '',
		'Title' => '',
		'Posted' => '',
		'Category' => '',
		'Subcategory' => '',
		'SmallDescription' => '',
		'FullDescription' => '',
		'news_image' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>