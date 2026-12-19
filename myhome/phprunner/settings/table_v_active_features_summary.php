<?php
global $runnerTableSettings;
$runnerTableSettings['v_active_features_summary'] = array(
	'name' => 'v_active_features_summary',
	'shortName' => 'v_active_features_summary',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'v_active_features_summary',
	'afterAddDetail' => 'v_active_features_summary',
	'detailsBadgeColor' => '4682b4',
	'sql' => 'SELECT
	id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	ui_entry,
	tech_stack,
	doc_url,
	qa_count
FROM
	v_active_features_summary',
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
			'sqlExpression' => 'id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'feature_id' => array(
			'name' => 'feature_id',
			'goodName' => 'feature_id',
			'strField' => 'feature_id',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'feature_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'major_category' => array(
			'name' => 'major_category',
			'goodName' => 'major_category',
			'strField' => 'major_category',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'major_category',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'minor_category' => array(
			'name' => 'minor_category',
			'goodName' => 'minor_category',
			'strField' => 'minor_category',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'minor_category',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'feature_name' => array(
			'name' => 'feature_name',
			'goodName' => 'feature_name',
			'strField' => 'feature_name',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'feature_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'edition' => array(
			'name' => 'edition',
			'goodName' => 'edition',
			'strField' => 'edition',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'edition',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'ui_entry' => array(
			'name' => 'ui_entry',
			'goodName' => 'ui_entry',
			'strField' => 'ui_entry',
			'index' => 7,
			'type' => 202,
			'sqlExpression' => 'ui_entry',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'tech_stack' => array(
			'name' => 'tech_stack',
			'goodName' => 'tech_stack',
			'strField' => 'tech_stack',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'tech_stack',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'doc_url' => array(
			'name' => 'doc_url',
			'goodName' => 'doc_url',
			'strField' => 'doc_url',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'doc_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		),
		'qa_count' => array(
			'name' => 'qa_count',
			'goodName' => 'qa_count',
			'strField' => 'qa_count',
			'index' => 10,
			'type' => 202,
			'sqlExpression' => 'qa_count',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_active_features_summary' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	ui_entry,
	tech_stack,
	doc_url,
	qa_count
FROM
	v_active_features_summary',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'id' 
				),
				'encrypted' => false,
				'columnName' => 'id' 
			),
			array(
				'sql' => 'feature_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'feature_id' 
				),
				'encrypted' => false,
				'columnName' => 'feature_id' 
			),
			array(
				'sql' => 'major_category',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'major_category' 
				),
				'encrypted' => false,
				'columnName' => 'major_category' 
			),
			array(
				'sql' => 'minor_category',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'minor_category' 
				),
				'encrypted' => false,
				'columnName' => 'minor_category' 
			),
			array(
				'sql' => 'feature_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'feature_name' 
				),
				'encrypted' => false,
				'columnName' => 'feature_name' 
			),
			array(
				'sql' => 'edition',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'edition' 
				),
				'encrypted' => false,
				'columnName' => 'edition' 
			),
			array(
				'sql' => 'ui_entry',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'ui_entry' 
				),
				'encrypted' => false,
				'columnName' => 'ui_entry' 
			),
			array(
				'sql' => 'tech_stack',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'tech_stack' 
				),
				'encrypted' => false,
				'columnName' => 'tech_stack' 
			),
			array(
				'sql' => 'doc_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'doc_url' 
				),
				'encrypted' => false,
				'columnName' => 'doc_url' 
			),
			array(
				'sql' => 'qa_count',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_active_features_summary',
					'name' => 'qa_count' 
				),
				'encrypted' => false,
				'columnName' => 'qa_count' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'v_active_features_summary',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'v_active_features_summary',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'id',
						'feature_id',
						'major_category',
						'minor_category',
						'feature_name',
						'edition',
						'ui_entry',
						'tech_stack',
						'doc_url',
						'qa_count' 
					),
					'name' => 'v_active_features_summary' 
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
			),
			array(
				'fieldIndex' => 8,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 9,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	ui_entry,
	tech_stack,
	doc_url,
	qa_count',
		'fromListSql' => 'FROM
	v_active_features_summary',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'v_active_features_summary',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'id',
			'feature_id',
			'major_category',
			'minor_category',
			'feature_name',
			'edition',
			'ui_entry',
			'tech_stack',
			'doc_url',
			'qa_count' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'id',
			'feature_id',
			'major_category',
			'minor_category',
			'feature_name',
			'edition',
			'ui_entry',
			'tech_stack',
			'doc_url',
			'qa_count' 
		) 
	),
	'connId' => 'conn1',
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
	$runnerTableLabels['v_active_features_summary'] = array(
	'tableCaption' => 'V Active Features Summary',
	'fieldLabels' => array(
		'id' => 'Id',
		'feature_id' => 'Feature Id',
		'major_category' => 'Major Category',
		'minor_category' => 'Minor Category',
		'feature_name' => 'Feature Name',
		'edition' => 'Edition',
		'ui_entry' => 'Ui Entry',
		'tech_stack' => 'Tech Stack',
		'doc_url' => 'Doc Url',
		'qa_count' => 'Qa Count' 
	),
	'fieldTooltips' => array(
		'id' => '',
		'feature_id' => '',
		'major_category' => '',
		'minor_category' => '',
		'feature_name' => '',
		'edition' => '',
		'ui_entry' => '',
		'tech_stack' => '',
		'doc_url' => '',
		'qa_count' => '' 
	),
	'fieldPlaceholders' => array(
		'id' => '',
		'feature_id' => '',
		'major_category' => '',
		'minor_category' => '',
		'feature_name' => '',
		'edition' => '',
		'ui_entry' => '',
		'tech_stack' => '',
		'doc_url' => '',
		'qa_count' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>